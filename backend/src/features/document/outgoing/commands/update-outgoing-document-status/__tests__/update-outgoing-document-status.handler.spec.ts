import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource } from "typeorm";
import { AdminNotificationService } from "../../../../../notification/services/admin-notification.service";
import { DocumentFileService } from "../../../../document-file/service/document-file.service";
import { OutgoingDocumentStatus } from "../../../entities/outgoing-document-entity";
import { OutgoingDocumentReadRepository } from "../../../repository/outgoing-documents.read.repository";
import { OutgoingDocumentWriteRepository } from "../../../repository/outgoing-documents.write.repository";
import { UpdateOutgoingDocumentStatusCommand } from "../update-outgoing-document-status.command";
import { UpdateOutgoingDocumentStatusHandler } from "../update-outgoing-document-status.handler";

describe("UpdateOutgoingDocumentStatusHandler", () => {
  let handler: UpdateOutgoingDocumentStatusHandler;
  let dataSource: { transaction: jest.Mock };
  let outgoingReadRepository: { findForUpdate: jest.Mock };
  let outgoingWriteRepository: { update: jest.Mock };
  let documentFileService: { findById: jest.Mock };
  let adminNotificationService: { notifyOutgoingStatusChanged: jest.Mock };

  beforeEach(async () => {
    dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (manager: any) => Promise<unknown>) => cb({})),
    };

    outgoingReadRepository = { findForUpdate: jest.fn() };
    outgoingWriteRepository = { update: jest.fn().mockResolvedValue(true) };

    documentFileService = { findById: jest.fn().mockResolvedValue({ code: "OUT-2024-0001" }) };
    adminNotificationService = {
      notifyOutgoingStatusChanged: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateOutgoingDocumentStatusHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: OutgoingDocumentReadRepository, useValue: outgoingReadRepository },
        { provide: OutgoingDocumentWriteRepository, useValue: outgoingWriteRepository },
        { provide: DocumentFileService, useValue: documentFileService },
        { provide: AdminNotificationService, useValue: adminNotificationService },
      ],
    }).compile();

    handler = module.get<UpdateOutgoingDocumentStatusHandler>(UpdateOutgoingDocumentStatusHandler);
  });

  const createCommand = (overrides: Partial<{
    id: string;
    status: OutgoingDocumentStatus;
    changedBy?: string;
    received_by?: string;
    date_received?: string;
  }> = {}) =>
    new UpdateOutgoingDocumentStatusCommand(
      overrides.id ?? "doc-123",
      overrides.status ?? OutgoingDocumentStatus.FOR_RELEASE,
      overrides.changedBy ?? "user-123",
      overrides.received_by,
      overrides.date_received,
    );

  describe("execute", () => {
    it("should transition status from FOR_RELEASE to RELEASED", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: OutgoingDocumentStatus.FOR_RELEASE,
        document_file_id: "file-123",
        subject: "Test Subject",
      });

      const command = createCommand({ status: OutgoingDocumentStatus.RELEASED });
      await handler.execute(command);

      expect(outgoingReadRepository.findForUpdate).toHaveBeenCalledWith(
        expect.any(Object),
        "doc-123",
      );
      expect(documentFileService.findById).toHaveBeenCalledWith(
        "file-123",
        expect.any(Object),
      );
      expect(outgoingWriteRepository.update).toHaveBeenCalledWith(
        expect.any(Object),
        "doc-123",
        { status: OutgoingDocumentStatus.RELEASED },
      );
      expect(adminNotificationService.notifyOutgoingStatusChanged).toHaveBeenCalledWith(
        expect.objectContaining({
          previousStatus: OutgoingDocumentStatus.FOR_RELEASE,
          newStatus: OutgoingDocumentStatus.RELEASED,
          documentId: "doc-123",
          subject: "Test Subject",
        }),
        expect.any(Object),
      );
    });

    it("should transition status from RELEASED to COMPLETED with received by and date received", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: OutgoingDocumentStatus.RELEASED,
        document_file_id: "file-123",
        subject: "Test Subject",
      });

      const command = createCommand({
        status: OutgoingDocumentStatus.COMPLETED,
        received_by: " Juan Dela Cruz ",
        date_received: "2024-01-15",
      });
      await handler.execute(command);

      expect(documentFileService.findById).toHaveBeenCalledWith(
        "file-123",
        expect.any(Object),
      );
      expect(outgoingWriteRepository.update).toHaveBeenCalledWith(
        expect.any(Object),
        "doc-123",
        expect.objectContaining({
          status: OutgoingDocumentStatus.COMPLETED,
          received_by: "Juan Dela Cruz",
          date_received: "2024-01-15",
        }),
      );
      expect(adminNotificationService.notifyOutgoingStatusChanged).toHaveBeenCalledWith(
        expect.objectContaining({
          previousStatus: OutgoingDocumentStatus.RELEASED,
          newStatus: OutgoingDocumentStatus.COMPLETED,
          documentId: "doc-123",
          subject: "Test Subject",
        }),
        expect.any(Object),
      );
    });

    it("should throw NotFoundException when outgoing document does not exist", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue(null);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(command)).rejects.toThrow("Outgoing document not found.");
    });

    it("should throw BadRequestException when document already has the status", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: OutgoingDocumentStatus.RELEASED,
      });

      const command = createCommand({ status: OutgoingDocumentStatus.RELEASED });
      await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Outgoing document already has this status.",
      );
    });

    it("should throw ConflictException when transitioning from COMPLETED", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: OutgoingDocumentStatus.COMPLETED,
      });

      const command = createCommand({ status: OutgoingDocumentStatus.RELEASED });
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Completed outgoing documents cannot change their status.",
      );
    });

    it("should throw BadRequestException for invalid status transition", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: OutgoingDocumentStatus.FOR_RELEASE,
      });

      const command = createCommand({ status: OutgoingDocumentStatus.COMPLETED });
      await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Invalid status transition. Cannot change status from 'for_release' to 'completed'.",
      );
    });

    it("should throw BadRequestException when completing without received_by", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: OutgoingDocumentStatus.RELEASED,
      });

      const command = createCommand({
        status: OutgoingDocumentStatus.COMPLETED,
        received_by: "   ",
      });
      await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Received by is required when completing an outgoing document.",
      );
    });

    it("should throw BadRequestException when completing without date_received", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: OutgoingDocumentStatus.RELEASED,
      });

      const command = createCommand({
        status: OutgoingDocumentStatus.COMPLETED,
        received_by: "Juan Dela Cruz",
      });
      await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Date received is required when completing an outgoing document.",
      );
    });

    it("should throw ConflictException when update fails", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: OutgoingDocumentStatus.FOR_RELEASE,
      });
      outgoingWriteRepository.update.mockResolvedValue(false);

      const command = createCommand({ status: OutgoingDocumentStatus.RELEASED });
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Outgoing document could not be updated.",
      );
    });
  });
});
