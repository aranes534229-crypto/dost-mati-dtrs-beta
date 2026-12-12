import {
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource } from "typeorm";
import { DocumentAuditDirection } from "../../../../audit/entity/document-audit.entity";
import { DocumentAuditService } from "../../../../audit/service/document-audit.service";
import { DocumentFileService } from "../../../../document-file/service/document-file.service";
import { OutgoingDocumentStatus } from "../../../entities/outgoing-document-entity";
import { OutgoingDocumentReadRepository } from "../../../repository/outgoing-documents.read.repository";
import { OutgoingDocumentWriteRepository } from "../../../repository/outgoing-documents.write.repository";
import { ArchiveOutgoingDocumentCommand } from "../archive-outgoing-document.command";
import { ArchiveOutgoingDocumentHandler } from "../archive-outgoing-document.handler";

describe("ArchiveOutgoingDocumentHandler", () => {
  let handler: ArchiveOutgoingDocumentHandler;
  let dataSource: { transaction: jest.Mock };
  let outgoingReadRepository: { findForUpdate: jest.Mock };
  let outgoingWriteRepository: { update: jest.Mock };
  let documentFileService: { findById: jest.Mock };
  let documentAuditService: { recordArchived: jest.Mock };

  beforeEach(async () => {
    dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (manager: any) => Promise<unknown>) => cb({})),
    };

    outgoingReadRepository = { findForUpdate: jest.fn() };
    outgoingWriteRepository = { update: jest.fn().mockResolvedValue(true) };
    documentFileService = {
      findById: jest.fn().mockResolvedValue({ code: "OUT-2024-0001" }),
    };
    documentAuditService = { recordArchived: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ArchiveOutgoingDocumentHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: OutgoingDocumentReadRepository, useValue: outgoingReadRepository },
        { provide: OutgoingDocumentWriteRepository, useValue: outgoingWriteRepository },
        { provide: DocumentFileService, useValue: documentFileService },
        { provide: DocumentAuditService, useValue: documentAuditService },
      ],
    }).compile();

    handler = module.get<ArchiveOutgoingDocumentHandler>(ArchiveOutgoingDocumentHandler);
  });

  const createCommand = (overrides: Partial<{ id: string; archivedById: string }> = {}) =>
    new ArchiveOutgoingDocumentCommand(overrides.id ?? "doc-123", overrides.archivedById ?? "user-123");

  describe("execute", () => {
    it("should archive a completed outgoing document", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        document_file_id: "file-123",
        status: OutgoingDocumentStatus.COMPLETED,
        subject: "Test Subject",
      });

      const command = createCommand();
      await handler.execute(command);

      expect(outgoingReadRepository.findForUpdate).toHaveBeenCalledWith(
        expect.any(Object),
        "doc-123",
      );
      expect(documentFileService.findById).toHaveBeenCalledWith("file-123", expect.any(Object));
      expect(outgoingWriteRepository.update).toHaveBeenCalledWith(
        expect.any(Object),
        "doc-123",
        expect.objectContaining({
          archived_at: expect.any(Date),
          archived_by_id: "user-123",
        }),
      );
      expect(documentAuditService.recordArchived).toHaveBeenCalledWith(
        expect.objectContaining({
          document_id: "doc-123",
          tracking_code: "OUT-2024-0001",
          direction: DocumentAuditDirection.OUTGOING,
          subject: "Test Subject",
          actor_id: "user-123",
        }),
        expect.any(Object),
      );
    });

    it("should throw NotFoundException when outgoing document does not exist", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue(null);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Outgoing document not found or already archived.",
      );
    });

    it("should throw ConflictException when document is not completed", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        document_file_id: "file-123",
        status: OutgoingDocumentStatus.FOR_RELEASE,
        subject: "Test Subject",
      });

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Only completed outgoing documents can be archived.",
      );
    });

    it("should throw NotFoundException when document file is missing", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        document_file_id: "file-123",
        status: OutgoingDocumentStatus.COMPLETED,
        subject: "Test Subject",
      });
      documentFileService.findById.mockResolvedValue(null);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Associated file not found for this document",
      );
    });

    it("should throw NotFoundException when document file has no code", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        document_file_id: "file-123",
        status: OutgoingDocumentStatus.COMPLETED,
        subject: "Test Subject",
      });
      documentFileService.findById.mockResolvedValue({});

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    });

    it("should throw ConflictException when update fails", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        document_file_id: "file-123",
        status: OutgoingDocumentStatus.COMPLETED,
        subject: "Test Subject",
      });
      outgoingWriteRepository.update.mockResolvedValue(false);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Outgoing document could not be archived.",
      );
    });
  });
});
