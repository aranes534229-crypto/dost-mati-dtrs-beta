import { ConflictException } from "@nestjs/common";
import { EventBus } from "@nestjs/cqrs";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource } from "typeorm";
import { FileDeletionJobService } from "../../../../../../storage/file-deletion/file-deletion.service";
import { buildDocumentKey } from "../../../../../../storage/s3/buildDocumentKey";
import { S3Service } from "../../../../../../storage/s3/s3.service";
import { capitalizeWords } from "../../../../../../util/capitalizer";
import { DocumentAuditService } from "../../../../audit/service/document-audit.service";
import { AdminNotificationService } from "../../../../../notification/services/admin-notification.service";
import { DocumentFileService } from "../../../../document-file/service/document-file.service";
import { DocumentTrackingTokenService } from "../../../../document-file/service/document-tracking-token.service";
import { generateDocumentCode } from "../../../../utils/document-code.util";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { AssignmentCounterService } from "../../../services/assignment-counter.service";
import { CreateIncomingDocumentCommand } from "../create-incoming-document.command";
import { CreateIncomingDocumentHandler } from "../create-incoming-document.handler";

jest.mock("../../../../../../storage/s3/buildDocumentKey");
jest.mock("../../../../../../util/capitalizer", () => ({
  capitalizeWords: jest.fn((str: string) =>
    str
      .trim()
      .split(/\s+/)
      .map((word: string) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" "),
  ),
}));
jest.mock("../../../../../document/utils/document-code.util");

describe("CreateIncomingDocumentHandler", () => {
  let handler: CreateIncomingDocumentHandler;
  let dataSource: { transaction: jest.Mock };
  let incomingWriteRepository: { create: jest.Mock; acquireLock: jest.Mock };
  let incomingReadRepository: { checkDuplicates: jest.Mock };
  let documentFileService: { create: jest.Mock; updateCode: jest.Mock };
  let s3Service: { upload: jest.Mock; delete: jest.Mock };
  let assignmentCounterService: { createIncomingDocumentCount: jest.Mock };
  let trackingService: { create: jest.Mock };
  let eventBus: { publish: jest.Mock };
  let fileDeletionService: {
    protectUpload: jest.Mock;
    confirmUpload: jest.Mock;
    cleanupFailedUpload: jest.Mock;
  };
  let documentAuditService: {
    recordCreated: jest.Mock;
    recordCreatedFromQueue: jest.Mock;
  };
  let adminNotificationService: { notifyIncomingCreated: jest.Mock };

  beforeEach(async () => {
    dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (manager: any) => Promise<unknown>) => cb({})),
    };

    incomingWriteRepository = {
      create: jest.fn().mockResolvedValue({
        id: "doc-123",
        tracking_sequence: 1,
      }),
      acquireLock: jest.fn().mockResolvedValue(undefined),
    };
    incomingReadRepository = {
      checkDuplicates: jest.fn().mockResolvedValue({ type: "none" }),
    };
    documentFileService = {
      create: jest.fn().mockResolvedValue({
        id: "file-123",
        file_name: "test.pdf",
        object_key: "incoming/2024/01/test.pdf",
        uploader_id: "user-123",
      }),
      updateCode: jest.fn().mockResolvedValue(undefined),
    };
    s3Service = {
      upload: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    assignmentCounterService = {
      createIncomingDocumentCount: jest.fn().mockResolvedValue(undefined),
    };
    trackingService = {
      create: jest.fn().mockResolvedValue("tracking-token-123"),
    };
    eventBus = { publish: jest.fn() };
    fileDeletionService = {
      protectUpload: jest.fn().mockResolvedValue("cleanup-job-123"),
      confirmUpload: jest.fn().mockResolvedValue(undefined),
      cleanupFailedUpload: jest.fn().mockResolvedValue(undefined),
    };
    documentAuditService = {
      recordCreated: jest.fn().mockResolvedValue(undefined),
      recordCreatedFromQueue: jest.fn().mockResolvedValue(undefined),
    };
    adminNotificationService = { notifyIncomingCreated: jest.fn().mockResolvedValue(undefined) };

    (buildDocumentKey as jest.Mock).mockReturnValue("incoming/2024/01/test-key");
    (generateDocumentCode as jest.Mock).mockReturnValue("INC-2024-0001");

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateIncomingDocumentHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: IncomingDocumentsWriteRepository, useValue: incomingWriteRepository },
        { provide: IncomingDocumentsReadRepository, useValue: incomingReadRepository },
        { provide: DocumentFileService, useValue: documentFileService },
        { provide: S3Service, useValue: s3Service },
        { provide: AssignmentCounterService, useValue: assignmentCounterService },
        { provide: DocumentTrackingTokenService, useValue: trackingService },
        { provide: DocumentAuditService, useValue: documentAuditService },
        { provide: AdminNotificationService, useValue: adminNotificationService },
        { provide: EventBus, useValue: eventBus },
        { provide: FileDeletionJobService, useValue: fileDeletionService },
      ],
    }).compile();

    handler = module.get<CreateIncomingDocumentHandler>(CreateIncomingDocumentHandler);
  });

  const createCommand = (
    overrides: Partial<{
      subject: string;
      document_from: string;
      recipient: string;
      date_received: string;
      summary: string;
      force: boolean;
      file: Express.Multer.File;
      uploaderId: string;
    }> = {},
  ) => {
    return new CreateIncomingDocumentCommand(
      {
        subject: overrides.subject ?? "Test Subject",
        document_from: overrides.document_from ?? "Test From",
        recipient: overrides.recipient ?? "Test To",
        date_received: overrides.date_received ?? "2024-01-15",
        summary: overrides.summary ?? "Test summary",
        force: overrides.force ?? false,
      },
      overrides.file ??
        ({
          originalname: "test.pdf",
          buffer: Buffer.from("test content"),
          mimetype: "application/pdf",
        } as Express.Multer.File),
      overrides.uploaderId ?? "user-123",
    );
  };

  describe("execute", () => {
    it("should successfully create incoming document", async () => {
      const command = createCommand();
      const result = await handler.execute(command);

      expect(fileDeletionService.protectUpload).toHaveBeenCalledWith(
        "incoming/2024/01/test-key",
      );
      expect(s3Service.upload).toHaveBeenCalledWith(
        "incoming/2024/01/test-key",
        expect.any(Buffer),
        "application/pdf",
      );
      expect(incomingWriteRepository.acquireLock).toHaveBeenCalledWith(
        expect.any(Object),
        "Test Subject",
        "Test From",
      );
      expect(incomingReadRepository.checkDuplicates).toHaveBeenCalledWith(
        expect.any(Object),
        {
          subject: "Test Subject",
          documentFrom: "Test From",
          force: false,
        },
      );
      expect(documentFileService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          file_name: "test.pdf",
          object_key: "incoming/2024/01/test-key",
          uploader_id: "user-123",
        }),
        expect.any(Object),
      );
      expect(incomingWriteRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          document_file_id: "file-123",
          subject: "Test Subject",
          document_from: "Test From",
          recipient: "Test To",
          date_received: "2024-01-15",
          summary: "Test summary",
        }),
        expect.any(Object),
      );
      expect(documentFileService.updateCode).toHaveBeenCalledWith(
        "file-123",
        "INC-2024-0001",
        expect.any(Object),
      );
      expect(assignmentCounterService.createIncomingDocumentCount).toHaveBeenCalledWith(
        "doc-123",
        expect.any(Object),
      );
      expect(trackingService.create).toHaveBeenCalledWith("file-123", expect.any(Object));
      expect(fileDeletionService.confirmUpload).toHaveBeenCalledWith(
        expect.any(Object),
        "cleanup-job-123",
      );
      expect(result).toEqual({
        id: "doc-123",
        documentFileId: "file-123",
        code: "INC-2024-0001",
        trackingToken: "tracking-token-123",
      });
    });

    it("should clean up S3 upload when transaction fails", async () => {
      incomingWriteRepository.create.mockRejectedValue(new Error("DB error"));

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow("DB error");

      expect(fileDeletionService.cleanupFailedUpload).toHaveBeenCalledWith(
        "incoming/2024/01/test-key",
        "cleanup-job-123",
        true,
      );
    });

    it("should not attempt S3 cleanup if upload never completed", async () => {
      s3Service.upload.mockRejectedValue(new Error("S3 upload failed"));

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow("S3 upload failed");

      expect(fileDeletionService.cleanupFailedUpload).toHaveBeenCalledWith(
        "incoming/2024/01/test-key",
        "cleanup-job-123",
        false,
      );
    });

    it("should rethrow the original error when cleanup fails (cleanup errors are swallowed in service)", async () => {
      incomingWriteRepository.create.mockRejectedValue(new Error("DB error"));
      // The cleanupFailedUpload swallows its own errors, so it doesn't throw
      // The original DB error should be rethrown
      fileDeletionService.cleanupFailedUpload.mockResolvedValue(undefined);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow("DB error");

      // Should still attempt cleanup
      expect(fileDeletionService.cleanupFailedUpload).toHaveBeenCalled();
    });

    it("should capitalize words in subject, document_from, and recipient", async () => {
      const command = createCommand({
        subject: "test subject",
        document_from: "test from",
        recipient: "test to",
      });

      await handler.execute(command);

      expect(capitalizeWords).toHaveBeenCalledWith("test subject");
      expect(capitalizeWords).toHaveBeenCalledWith("test from");
      expect(capitalizeWords).toHaveBeenCalledWith("test to");
    });

    it("should throw ConflictException when duplicate document exists", async () => {
      incomingReadRepository.checkDuplicates.mockResolvedValue({
        type: "conflict",
        conflicts: [
          {
            id: "existing-doc-1",
            code: "INC-2024-0001",
            columns: ["subject", "document_from"],
          },
        ],
      });

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toMatchObject({
        response: {
          code: "INCOMING_DOCUMENT_DUPLICATE_CONFLICT",
          message:
            "An incoming document with the same subject and document source already exists.",
          conflicts: [
            {
              id: "existing-doc-1",
              code: "INC-2024-0001",
              columns: ["subject", "document_from"],
            },
          ],
        },
      });

      // Should not proceed to S3 upload or DB operations when duplicate detected
      expect(s3Service.upload).not.toHaveBeenCalled();
      expect(incomingWriteRepository.create).not.toHaveBeenCalled();
      expect(documentFileService.create).not.toHaveBeenCalled();
    });

    it("should skip duplicate check when force is true", async () => {
      const command = createCommand({ force: true });

      await handler.execute(command);

      expect(incomingReadRepository.checkDuplicates).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ force: true }),
      );
      // Should proceed with creation when force is true
      expect(s3Service.upload).toHaveBeenCalled();
      expect(incomingWriteRepository.create).toHaveBeenCalled();
    });
  });
});
