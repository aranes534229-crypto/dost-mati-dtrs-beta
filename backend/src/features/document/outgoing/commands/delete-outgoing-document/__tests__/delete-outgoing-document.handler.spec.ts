import {
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource } from "typeorm";
import { DocumentAuditDirection } from "../../../../audit/entity/document-audit.entity";
import { DocumentAuditService } from "../../../../audit/service/document-audit.service";
import { DocumentFileRepository } from "../../../../document-file/repository/document-file.repository";
import { DocumentTrackingTokenRepository } from "../../../../document-file/repository/document-tracking-token.repository";
import { OutgoingDocumentReadRepository } from "../../../repository/outgoing-documents.read.repository";
import { OutgoingDocumentWriteRepository } from "../../../repository/outgoing-documents.write.repository";
import { FileDeletionStore } from "../../../../../../storage/file-deletion/file-deletion.store";
import { DeleteOutgoingDocumentCommand } from "../delete-outgoing-document.command";
import { DeleteOutgoingDocumentHandler } from "../delete-outgoing-document.handler";

describe("DeleteOutgoingDocumentHandler", () => {
  let handler: DeleteOutgoingDocumentHandler;
  let dataSource: { transaction: jest.Mock };
  let outgoingReadRepository: { findForUpdate: jest.Mock };
  let outgoingWriteRepository: { delete: jest.Mock };
  let documentTrackingTokenRepository: { deleteByDocumentFileId: jest.Mock };
  let documentFileRepository: { findById: jest.Mock; delete: jest.Mock };
  let fileDeletionStore: { enqueue: jest.Mock };
  let documentAuditService: { recordDeleted: jest.Mock };

  beforeEach(async () => {
    dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (manager: any) => Promise<unknown>) => cb({})),
    };

    outgoingReadRepository = { findForUpdate: jest.fn() };
    outgoingWriteRepository = { delete: jest.fn().mockResolvedValue(true) };
    documentTrackingTokenRepository = { deleteByDocumentFileId: jest.fn().mockResolvedValue(true) };
    documentFileRepository = {
      findById: jest.fn().mockResolvedValue({
        code: "OUT-2024-0001",
        object_key: "outgoing/2024/01/test.pdf",
      }),
      delete: jest.fn().mockResolvedValue(true),
    };
    fileDeletionStore = { enqueue: jest.fn().mockResolvedValue("deletion-job-123") };
    documentAuditService = { recordDeleted: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeleteOutgoingDocumentHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: OutgoingDocumentReadRepository, useValue: outgoingReadRepository },
        { provide: OutgoingDocumentWriteRepository, useValue: outgoingWriteRepository },
        { provide: DocumentTrackingTokenRepository, useValue: documentTrackingTokenRepository },
        { provide: DocumentFileRepository, useValue: documentFileRepository },
        { provide: FileDeletionStore, useValue: fileDeletionStore },
        { provide: DocumentAuditService, useValue: documentAuditService },
      ],
    }).compile();

    handler = module.get<DeleteOutgoingDocumentHandler>(DeleteOutgoingDocumentHandler);
  });

  const createCommand = (overrides: Partial<{ outgoingDocumentId: string; actorId: string }> = {}) =>
    new DeleteOutgoingDocumentCommand(
      overrides.outgoingDocumentId ?? "doc-123",
      overrides.actorId ?? "user-123",
    );

  const givenArchivedDocument = () => {
    outgoingReadRepository.findForUpdate.mockResolvedValue({
      id: "doc-123",
      document_file_id: "file-123",
      archived_at: new Date(),
      archived_by_id: "user-123",
      subject: "Test Subject",
    });
  };

  describe("execute", () => {
    it("should delete an archived outgoing document and its file", async () => {
      givenArchivedDocument();

      const command = createCommand();
      await handler.execute(command);

      expect(outgoingReadRepository.findForUpdate).toHaveBeenCalledWith(
        expect.any(Object),
        "doc-123",
      );
      expect(documentFileRepository.findById).toHaveBeenCalledWith("file-123", expect.any(Object));
      expect(documentTrackingTokenRepository.deleteByDocumentFileId).toHaveBeenCalledWith(
        expect.any(Object),
        "file-123",
      );
      expect(outgoingWriteRepository.delete).toHaveBeenCalledWith(expect.any(Object), "doc-123");
      expect(documentFileRepository.delete).toHaveBeenCalledWith(
        "file-123",
        expect.any(Object),
      );
      expect(documentAuditService.recordDeleted).toHaveBeenCalledWith(
        expect.objectContaining({
          document_id: "doc-123",
          tracking_code: "OUT-2024-0001",
          direction: DocumentAuditDirection.OUTGOING,
          subject: "Test Subject",
          actor_id: "user-123",
        }),
        expect.any(Object),
      );
      expect(fileDeletionStore.enqueue).toHaveBeenCalledWith(
        expect.any(Object),
        "outgoing/2024/01/test.pdf",
      );
    });

    it("should throw NotFoundException when outgoing document does not exist", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue(null);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(command)).rejects.toThrow("Outgoing document not found.");
    });

    it("should throw ConflictException when document is not archived", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        document_file_id: "file-123",
        archived_at: null,
        archived_by_id: null,
        subject: "Test Subject",
      });

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Outgoing document must be archived before it can be deleted.",
      );
    });

    it("should throw NotFoundException when document file is missing", async () => {
      givenArchivedDocument();
      documentFileRepository.findById.mockResolvedValue(null);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Associated file not found for this document",
      );
    });

    it("should throw NotFoundException when document file has no code", async () => {
      givenArchivedDocument();
      documentFileRepository.findById.mockResolvedValue({});

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(command)).rejects.toThrow("Document file code not found");
    });

    it("should throw InternalServerErrorException when outgoing document deletion fails", async () => {
      givenArchivedDocument();
      outgoingWriteRepository.delete.mockResolvedValue(false);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(
        InternalServerErrorException,
      );
      await expect(handler.execute(command)).rejects.toThrow(
        "Failed to delete outgoing document.",
      );
    });

    it("should throw InternalServerErrorException when document file deletion fails", async () => {
      givenArchivedDocument();
      documentFileRepository.delete.mockResolvedValue(false);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(
        InternalServerErrorException,
      );
      await expect(handler.execute(command)).rejects.toThrow(
        "Failed to delete document file.",
      );
    });
  });
});
