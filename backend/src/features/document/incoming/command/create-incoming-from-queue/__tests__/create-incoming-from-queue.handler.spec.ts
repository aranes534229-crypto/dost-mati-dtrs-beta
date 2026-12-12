import { ConflictException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource } from "typeorm";
import { generateDocumentCode } from "../../../../../document/utils/document-code.util";
import { AdminNotificationService } from "../../../../../notification/services/admin-notification.service";
import { UserNotificationService } from "../../../../../notification/services/user-notification.service";
import { DocumentAuditService } from "../../../../audit/service/document-audit.service";
import { DocumentFileService } from "../../../../document-file/service/document-file.service";
import { ExtractedDocumentQueueService } from "../../../../extracted-document-queue/service/extracted-document-queue.service";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { AssignmentCounterService } from "../../../services/assignment-counter.service";
import { CreateIncomingFromQueueCommand } from "../create-incoming-from-queue.command";
import { CreateIncomingFromQueueHandler } from "../create-incoming-from-queue.handler";

jest.mock("../../../../../../util/capitalizer", () => ({
  capitalizeWords: jest.fn((str: string) =>
    str
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" "),
  ),
}));
jest.mock("../../../../../document/utils/document-code.util");

describe("CreateIncomingFromQueueHandler", () => {
  let handler: CreateIncomingFromQueueHandler;
  let dataSource: { transaction: jest.Mock };
  let extractedDocumentQueueService: { approveIfPending: jest.Mock };
  let incomingWriteRepository: { create: jest.Mock; acquireLock: jest.Mock };
  let incomingReadRepository: { checkDuplicates: jest.Mock };
  let documentFileService: { updateCode: jest.Mock };
  let counterService: { createIncomingDocumentCount: jest.Mock };
  let documentAuditService: { recordCreatedFromQueue: jest.Mock };
  let adminNotificationService: { notifyIncomingCreatedFromQueue: jest.Mock };
  let userNotificationService: { notifyQueueDocumentApproved: jest.Mock };

  beforeEach(async () => {
    dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (manager: any) => Promise<unknown>) => cb({})),
    };

    extractedDocumentQueueService = {
      approveIfPending: jest.fn().mockResolvedValue({
        id: "queue-123",
        document_file_id: "file-123",
      }),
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
      findById: jest.fn().mockResolvedValue({ code: "INC-2024-0001" }),
      updateCode: jest.fn().mockResolvedValue(undefined),
    };
    counterService = {
      createIncomingDocumentCount: jest.fn().mockResolvedValue(undefined),
    };
    documentAuditService = {
      recordCreatedFromQueue: jest.fn().mockResolvedValue(undefined),
    };
    adminNotificationService = {
      notifyIncomingCreatedFromQueue: jest.fn().mockResolvedValue(undefined),
    };
    userNotificationService = {
      notifyQueueDocumentApproved: jest.fn().mockResolvedValue(undefined),
    };

    (generateDocumentCode as jest.Mock).mockReturnValue("INC-2024-0001");

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateIncomingFromQueueHandler,
        { provide: DataSource, useValue: dataSource },
        {
          provide: ExtractedDocumentQueueService,
          useValue: extractedDocumentQueueService,
        },
        { provide: IncomingDocumentsWriteRepository, useValue: incomingWriteRepository },
        { provide: IncomingDocumentsReadRepository, useValue: incomingReadRepository },
        { provide: DocumentFileService, useValue: documentFileService },
        { provide: AssignmentCounterService, useValue: counterService },
        { provide: DocumentAuditService, useValue: documentAuditService },
        { provide: AdminNotificationService, useValue: adminNotificationService },
        { provide: UserNotificationService, useValue: userNotificationService },
      ],
    }).compile();

    handler = module.get<CreateIncomingFromQueueHandler>(CreateIncomingFromQueueHandler);
  });

  const createCommand = (
    overrides: Partial<{
      queueId: string;
      subject: string;
      document_from: string;
      recipient: string;
      date_received: string;
      summary: string;
      force: boolean;
    }> = {},
  ) => {
    return new CreateIncomingFromQueueCommand(overrides.queueId ?? "queue-123", {
      subject: overrides.subject ?? "Test Subject",
      document_from: overrides.document_from ?? "Test From",
      recipient: overrides.recipient ?? "Test To",
      date_received: overrides.date_received ?? "2024-01-15",
      summary: overrides.summary ?? "Test summary",
      force: overrides.force ?? false,
    });
  };

  describe("execute", () => {
    it("should successfully create incoming document from approved queue", async () => {
      const command = createCommand();
      const result = await handler.execute(command);

      expect(extractedDocumentQueueService.approveIfPending).toHaveBeenCalledWith(
        "queue-123",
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
      expect(counterService.createIncomingDocumentCount).toHaveBeenCalledWith(
        "doc-123",
        expect.any(Object),
      );
      expect(result).toEqual({
        id: "doc-123",
        documentFileId: "file-123",
        code: "INC-2024-0001",
      });
    });

    it("should capitalize words in subject, document_from, and recipient", async () => {
      const command = createCommand({
        subject: "test subject",
        document_from: "test from",
        recipient: "test to",
      });

      await handler.execute(command);

      // The handler uses capitalizeWords internally, we just verify the create was called with capitalized values
      expect(incomingWriteRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: "Test Subject",
          document_from: "Test From",
          recipient: "Test To",
        }),
        expect.any(Object),
      );
    });

    it("should create global counter only (no routing counter)", async () => {
      const command = createCommand();
      await handler.execute(command);

      expect(counterService.createIncomingDocumentCount).toHaveBeenCalledWith(
        "doc-123",
        expect.any(Object),
      );
    });

    it("should throw ConflictException when duplicate document exists", async () => {
      incomingReadRepository.checkDuplicates.mockResolvedValue({
        type: "conflict",
        conflicts: [
          { id: "existing-doc-1", code: "INC-2024-0001", columns: ["subject", "document_from"] },
        ],
      });

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toMatchObject({
        response: {
          code: "INCOMING_DOCUMENT_DUPLICATE_CONFLICT",
          message: "An incoming document with the same subject and document source already exists.",
          conflicts: [
            { id: "existing-doc-1", code: "INC-2024-0001", columns: ["subject", "document_from"] },
          ],
        },
      });

      // Should not proceed to queue approval or DB operations when duplicate detected
      expect(extractedDocumentQueueService.approveIfPending).not.toHaveBeenCalled();
      expect(incomingWriteRepository.create).not.toHaveBeenCalled();
    });

    it("should skip duplicate check when force is true", async () => {
      const command = createCommand({ force: true });

      await handler.execute(command);

      expect(incomingReadRepository.checkDuplicates).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ force: true }),
      );
      // Should proceed with creation when force is true
      expect(extractedDocumentQueueService.approveIfPending).toHaveBeenCalled();
      expect(incomingWriteRepository.create).toHaveBeenCalled();
    });
  });
});
