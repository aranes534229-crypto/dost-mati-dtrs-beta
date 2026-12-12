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
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { FileDeletionStore } from "../../../../../../storage/file-deletion/file-deletion.store";
import { DeleteIncomingDocumentCommand } from "../delete-incoming-document.command";
import { DeleteIncomingDocumentHandler } from "../delete-incoming-document.handler";

describe("DeleteIncomingDocumentHandler", () => {
  let handler: DeleteIncomingDocumentHandler;
  let dataSource: { transaction: jest.Mock };
  let incomingReadRepository: { findForUpdate: jest.Mock };
  let incomingWriteRepository: { delete: jest.Mock };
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

    incomingReadRepository = { findForUpdate: jest.fn() };
    incomingWriteRepository = { delete: jest.fn().mockResolvedValue(true) };
    documentTrackingTokenRepository = { deleteByDocumentFileId: jest.fn().mockResolvedValue(true) };
    documentFileRepository = {
      findById: jest.fn().mockResolvedValue({
        code: "INC-2024-0001",
        object_key: "incoming/2024/01/test.pdf",
      }),
      delete: jest.fn().mockResolvedValue(true),
    };
    fileDeletionStore = { enqueue: jest.fn().mockResolvedValue("deletion-job-123") };
    documentAuditService = { recordDeleted: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeleteIncomingDocumentHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: IncomingDocumentsReadRepository, useValue: incomingReadRepository },
        { provide: IncomingDocumentsWriteRepository, useValue: incomingWriteRepository },
        { provide: DocumentTrackingTokenRepository, useValue: documentTrackingTokenRepository },
        { provide: DocumentFileRepository, useValue: documentFileRepository },
        { provide: FileDeletionStore, useValue: fileDeletionStore },
        { provide: DocumentAuditService, useValue: documentAuditService },
      ],
    }).compile();

    handler = module.get<DeleteIncomingDocumentHandler>(DeleteIncomingDocumentHandler);
  });

  const createCommand = (overrides: Partial<{ incomingDocumentId: string; actorId: string }> = {}) =>
    new DeleteIncomingDocumentCommand(
      overrides.incomingDocumentId ?? "doc-123",
      overrides.actorId ?? "user-123",
    );

  const givenArchivedDocument = () => {
    incomingReadRepository.findForUpdate.mockResolvedValue({
      id: "doc-123",
      document_file_id: "file-123",
      archived_at: new Date(),
      archived_by_id: "user-123",
      subject: "Test Subject",
    });
  };

  describe("execute", () => {
    it("should delete an archived incoming document and its file", async () => {
      givenArchivedDocument();

      const command = createCommand();
      await handler.execute(command);

      expect(incomingReadRepository.findForUpdate).toHaveBeenCalledWith(
        expect.any(Object),
        "doc-123",
      );
      expect(documentFileRepository.findById).toHaveBeenCalledWith("file-123", expect.any(Object));
      expect(documentTrackingTokenRepository.deleteByDocumentFileId).toHaveBeenCalledWith(
        expect.any(Object),
        "file-123",
      );
      expect(incomingWriteRepository.delete).toHaveBeenCalledWith(expect.any(Object), "doc-123");
      expect(documentFileRepository.delete).toHaveBeenCalledWith(
        "file-123",
        expect.any(Object),
      );
      expect(documentAuditService.recordDeleted).toHaveBeenCalledWith(
        expect.objectContaining({
          document_id: "doc-123",
          tracking_code: "INC-2024-0001",
          direction: DocumentAuditDirection.INCOMING,
          subject: "Test Subject",
          actor_id: "user-123",
        }),
        expect.any(Object),
      );
      expect(fileDeletionStore.enqueue).toHaveBeenCalledWith(
        expect.any(Object),
        "incoming/2024/01/test.pdf",
      );
    });

    it("should throw NotFoundException when incoming document does not exist", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue(null);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(command)).rejects.toThrow("Incoming document not found.");
    });

    it("should throw ConflictException when document is not archived", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        document_file_id: "file-123",
        archived_at: null,
        archived_by_id: null,
        subject: "Test Subject",
      });

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Incoming document must be archived before it can be deleted.",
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

    it("should throw InternalServerErrorException when incoming document deletion fails", async () => {
      givenArchivedDocument();
      incomingWriteRepository.delete.mockResolvedValue(false);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(
        InternalServerErrorException,
      );
      await expect(handler.execute(command)).rejects.toThrow(
        "Failed to delete incoming document.",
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
