import {
  ConflictException,
} from "@nestjs/common";
import { EventBus } from "@nestjs/cqrs";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource } from "typeorm";
import { FileDeletionJobService } from "../../../../../../storage/file-deletion/file-deletion.service";
import { buildDocumentKey } from "../../../../../../storage/s3/buildDocumentKey";
import { S3Service } from "../../../../../../storage/s3/s3.service";
import { capitalizeWords } from "../../../../../../util/capitalizer";
import { AdminNotificationService } from "../../../../../notification/services/admin-notification.service";
import { DocumentAuditDirection } from "../../../../audit/entity/document-audit.entity";
import { DocumentAuditService } from "../../../../audit/service/document-audit.service";
import { DocumentFileService } from "../../../../document-file/service/document-file.service";
import { generateDocumentCode } from "../../../../utils/document-code.util";
import { OutgoingDocumentReadRepository } from "../../../repository/outgoing-documents.read.repository";
import { OutgoingDocumentWriteRepository } from "../../../repository/outgoing-documents.write.repository";
import { CreateOutgoingDocumentCommand } from "../create-outgoing-document.command";
import { CreateOutgoingDocumentHandler } from "../create-outgoing-document.handler";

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

describe("CreateOutgoingDocumentHandler", () => {
  let handler: CreateOutgoingDocumentHandler;
  let dataSource: { transaction: jest.Mock };
  let outgoingWriteRepository: { create: jest.Mock; acquireLock: jest.Mock };
  let outgoingReadRepository: { checkDuplicates: jest.Mock };
  let documentFileService: { create: jest.Mock; updateCode: jest.Mock };
  let s3Service: { upload: jest.Mock };
  let eventBus: { publish: jest.Mock };
  let notificationService: { notifyOutgoingCreated: jest.Mock };
  let fileDeletionService: {
    protectUpload: jest.Mock;
    confirmUpload: jest.Mock;
    cleanupFailedUpload: jest.Mock;
  };
  let documentAuditService: { recordCreated: jest.Mock };

  beforeEach(async () => {
    dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (manager: any) => Promise<unknown>) => cb({})),
    };

    outgoingWriteRepository = {
      create: jest.fn().mockResolvedValue({
        id: "doc-123",
        tracking_sequence: 1,
        subject: "Test Subject",
        to: "Test To",
      }),
      acquireLock: jest.fn().mockResolvedValue(undefined),
    };
    outgoingReadRepository = {
      checkDuplicates: jest.fn().mockResolvedValue({ type: "none" }),
    };
    documentFileService = {
      create: jest.fn().mockResolvedValue({
        id: "file-123",
        file_name: "test.pdf",
        object_key: "outgoing/2024/01/test.pdf",
        uploader_id: "user-123",
      }),
      updateCode: jest.fn().mockResolvedValue(undefined),
    };
    s3Service = { upload: jest.fn().mockResolvedValue(undefined) };
    eventBus = { publish: jest.fn() };
    notificationService = { notifyOutgoingCreated: jest.fn().mockResolvedValue(undefined) };
    fileDeletionService = {
      protectUpload: jest.fn().mockResolvedValue("cleanup-job-123"),
      confirmUpload: jest.fn().mockResolvedValue(undefined),
      cleanupFailedUpload: jest.fn().mockResolvedValue(undefined),
    };
    documentAuditService = {
      recordCreated: jest.fn().mockResolvedValue(undefined),
    };

    (buildDocumentKey as jest.Mock).mockReturnValue("outgoing/2024/01/test-key");
    (generateDocumentCode as jest.Mock).mockReturnValue("OUT-2024-0001");

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateOutgoingDocumentHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: OutgoingDocumentWriteRepository, useValue: outgoingWriteRepository },
        { provide: OutgoingDocumentReadRepository, useValue: outgoingReadRepository },
        { provide: DocumentFileService, useValue: documentFileService },
        { provide: S3Service, useValue: s3Service },
        { provide: EventBus, useValue: eventBus },
        { provide: DocumentAuditService, useValue: documentAuditService },
        { provide: AdminNotificationService, useValue: notificationService },
        { provide: FileDeletionJobService, useValue: fileDeletionService },
      ],
    }).compile();

    handler = module.get<CreateOutgoingDocumentHandler>(CreateOutgoingDocumentHandler);
  });

  const createCommand = (
    overrides: Partial<{
      subject: string;
      to: string;
      date_prepared: string;
      summary: string;
      force: boolean;
      file: Express.Multer.File;
      uploaderId: string;
    }> = {},
  ) => {
    return new CreateOutgoingDocumentCommand(
      {
        subject: overrides.subject ?? "Test Subject",
        to: overrides.to ?? "Test To",
        date_prepared: overrides.date_prepared ?? "2024-01-15",
        summary: overrides.summary ?? "Test summary",
        force: overrides.force ?? false,
      },
      overrides.file ??
        ({
          originalname: "test.pdf",
          buffer: Buffer.from("test content"),
          mimetype: "application/pdf",
          size: 1024,
        } as Express.Multer.File),
      overrides.uploaderId ?? "user-123",
    );
  };

  describe("execute", () => {
    it("should successfully create outgoing document", async () => {
      const command = createCommand();
      const result = await handler.execute(command);

      expect(fileDeletionService.protectUpload).toHaveBeenCalledWith(
        "outgoing/2024/01/test-key",
      );
      expect(s3Service.upload).toHaveBeenCalledWith(
        "outgoing/2024/01/test-key",
        expect.any(Buffer),
        "application/pdf",
      );
      expect(outgoingWriteRepository.acquireLock).toHaveBeenCalledWith(
        expect.any(Object),
        "Test Subject",
        "Test To",
      );
      expect(outgoingReadRepository.checkDuplicates).toHaveBeenCalledWith(
        expect.any(Object),
        {
          subject: "Test Subject",
          to: "Test To",
          force: false,
        },
      );
      expect(documentFileService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          file_name: "test.pdf",
          object_key: "outgoing/2024/01/test-key",
          uploader_id: "user-123",
        }),
        expect.any(Object),
      );
      expect(outgoingWriteRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          document_file_id: "file-123",
          subject: "Test Subject",
          to: "Test To",
          date_prepared: "2024-01-15",
          summary: "Test summary",
        }),
        expect.any(Object),
      );
      expect(generateDocumentCode).toHaveBeenCalledWith("outgoing", 1);
      expect(documentFileService.updateCode).toHaveBeenCalledWith(
        "file-123",
        "OUT-2024-0001",
        expect.any(Object),
      );
      expect(documentAuditService.recordCreated).toHaveBeenCalledWith(
        expect.objectContaining({
          document_id: "doc-123",
          tracking_code: "OUT-2024-0001",
          direction: DocumentAuditDirection.OUTGOING,
          subject: "Test Subject",
          actor_id: "user-123",
        }),
        expect.any(Object),
      );
      expect(fileDeletionService.confirmUpload).toHaveBeenCalledWith(
        expect.any(Object),
        "cleanup-job-123",
      );
      expect(notificationService.notifyOutgoingCreated).toHaveBeenCalledWith(
        expect.objectContaining({
          documentId: "doc-123",
          documentCode: "OUT-2024-0001",
          subject: "Test Subject",
          actorId: "user-123",
        }),
        expect.any(Object),
      );
      expect(result).toEqual({
        id: "doc-123",
        documentFileId: "file-123",
        code: "OUT-2024-0001",
      });
    });

    it("should clean up S3 upload when transaction fails", async () => {
      outgoingWriteRepository.create.mockRejectedValue(new Error("DB error"));

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow("DB error");

      expect(fileDeletionService.cleanupFailedUpload).toHaveBeenCalledWith(
        "outgoing/2024/01/test-key",
        "cleanup-job-123",
        true,
      );
    });

    it("should not attempt S3 cleanup if upload never completed", async () => {
      s3Service.upload.mockRejectedValue(new Error("S3 upload failed"));

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow("S3 upload failed");

      expect(fileDeletionService.cleanupFailedUpload).toHaveBeenCalledWith(
        "outgoing/2024/01/test-key",
        "cleanup-job-123",
        false,
      );
    });

    it("should rethrow the original error when cleanup fails", async () => {
      outgoingWriteRepository.create.mockRejectedValue(new Error("DB error"));
      fileDeletionService.cleanupFailedUpload.mockResolvedValue(undefined);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow("DB error");

      expect(fileDeletionService.cleanupFailedUpload).toHaveBeenCalled();
    });

    it("should capitalize words in subject and to", async () => {
      const command = createCommand({ subject: "test subject", to: "test to" });

      await handler.execute(command);

      expect(capitalizeWords).toHaveBeenCalledWith("test subject");
      expect(capitalizeWords).toHaveBeenCalledWith("test to");
    });

    it("should throw ConflictException when duplicate document exists", async () => {
      outgoingReadRepository.checkDuplicates.mockResolvedValue({
        type: "conflict",
        conflicts: [
          {
            id: "existing-doc-1",
            code: "OUT-2024-0001",
            columns: ["subject", "to"],
          },
        ],
      });

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toMatchObject({
        response: {
          code: "OUTGOING_DOCUMENT_DUPLICATE_CONFLICT",
          message:
            "An incoming document with the same subject and document source already exists.",
          conflicts: [
            {
              id: "existing-doc-1",
              code: "OUT-2024-0001",
              columns: ["subject", "to"],
            },
          ],
        },
      });

      // S3 upload happens before the duplicate check inside the transaction,
      // so upload and cleanup still run, but document creation does not.
      expect(s3Service.upload).toHaveBeenCalled();
      expect(fileDeletionService.cleanupFailedUpload).toHaveBeenCalledWith(
        "outgoing/2024/01/test-key",
        "cleanup-job-123",
        true,
      );
      expect(outgoingWriteRepository.create).not.toHaveBeenCalled();
      expect(documentFileService.create).not.toHaveBeenCalled();
    });

    it("should proceed with creation when force is true", async () => {
      const command = createCommand({ force: true });

      await handler.execute(command);

      expect(outgoingReadRepository.checkDuplicates).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ force: true }),
      );
      expect(s3Service.upload).toHaveBeenCalled();
      expect(outgoingWriteRepository.create).toHaveBeenCalled();
    });
  });
});
