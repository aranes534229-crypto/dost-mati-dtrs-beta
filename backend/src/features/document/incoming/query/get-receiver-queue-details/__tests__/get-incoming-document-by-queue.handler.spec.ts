import { Test, type TestingModule } from "@nestjs/testing";
import { ExtractedDocumentQueueStatus } from "../../../../extracted-document-queue/entities/extracted-document-queue.entity";
import { ExtractedDocumentQueueService } from "../../../../extracted-document-queue/service/extracted-document-queue.service";
import { InvalidationResponseRepository } from "../../../../extracted-document-queue/repository/invalidation-response.repository";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { GetReceiverQueueDetailsHandler } from "../get-incoming-document-by-queue.handler";
import { GetReceiverQueueDetailsQuery } from "../get-receiver-queue-details.query";

describe("GetReceiverQueueDetailsHandler", () => {
  let handler: GetReceiverQueueDetailsHandler;
  let extractedDocumentQueueService: { findOne: jest.Mock };
  let incomingReadRepository: { findByDocumentFileId: jest.Mock };
  let invalidationResponseRepository: { findByQueueId: jest.Mock };

  beforeEach(async () => {
    extractedDocumentQueueService = { findOne: jest.fn().mockResolvedValue(null) };
    incomingReadRepository = { findByDocumentFileId: jest.fn().mockResolvedValue(null) };
    invalidationResponseRepository = { findByQueueId: jest.fn().mockResolvedValue(null) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetReceiverQueueDetailsHandler,
        { provide: ExtractedDocumentQueueService, useValue: extractedDocumentQueueService },
        { provide: IncomingDocumentsReadRepository, useValue: incomingReadRepository },
        { provide: InvalidationResponseRepository, useValue: invalidationResponseRepository },
      ],
    }).compile();

    handler = module.get<GetReceiverQueueDetailsHandler>(GetReceiverQueueDetailsHandler);
  });

  const createQuery = (overrides: Partial<{
    queueId: string;
  }> = {}) => {
    return new GetReceiverQueueDetailsQuery(
      overrides.queueId ?? "queue-123",
    );
  };

  describe("execute", () => {
    it("should return incoming document details when queue is APPROVED", async () => {
      extractedDocumentQueueService.findOne.mockResolvedValue({
        id: "queue-123",
        status: ExtractedDocumentQueueStatus.APPROVED,
        document_file_id: "file-123",
      });
      incomingReadRepository.findByDocumentFileId.mockResolvedValue({
        id: "doc-123",
        subject: "Test Subject",
        document_from: "Test From",
        recipient: "Test To",
        date_received: "2024-01-15",
        summary: "Test summary",
        updated_at: new Date("2024-01-15"),
        created_at: new Date("2024-01-15"),
        status: "PENDING",
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(extractedDocumentQueueService.findOne).toHaveBeenCalledWith("queue-123");
      expect(incomingReadRepository.findByDocumentFileId).toHaveBeenCalledWith("file-123");
      expect(result).toEqual({
        subject: "Test Subject",
        from: "Test From",
        to: "Test To",
        date_received: "2024-01-15",
        summary: "Test summary",
        updated_at: expect.any(Date),
        created_at: expect.any(Date),
        status: "PENDING",
      });
    });

    it("should return null when queue is APPROVED but incoming document not found", async () => {
      extractedDocumentQueueService.findOne.mockResolvedValue({
        id: "queue-123",
        status: ExtractedDocumentQueueStatus.APPROVED,
        document_file_id: "file-123",
      });
      incomingReadRepository.findByDocumentFileId.mockResolvedValue(null);

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result).toBeNull();
    });

    it("should return invalidation response when queue is INVALIDATED", async () => {
      extractedDocumentQueueService.findOne.mockResolvedValue({
        id: "queue-123",
        status: ExtractedDocumentQueueStatus.INVALIDATED,
        document_file_id: "file-123",
      });
      invalidationResponseRepository.findByQueueId.mockResolvedValue({
        id: "inval-123",
        response: "Invalid document",
        created_at: new Date("2024-01-15"),
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(invalidationResponseRepository.findByQueueId).toHaveBeenCalledWith("queue-123");
      expect(result).toEqual({
        response: "Invalid document",
        created_at: expect.any(Date),
      });
    });

    it("should return null when queue is INVALIDATED but no invalidation response", async () => {
      extractedDocumentQueueService.findOne.mockResolvedValue({
        id: "queue-123",
        status: ExtractedDocumentQueueStatus.INVALIDATED,
        document_file_id: "file-123",
      });
      invalidationResponseRepository.findByQueueId.mockResolvedValue(null);

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result).toBeNull();
    });

    it("should return null for other queue statuses", async () => {
      extractedDocumentQueueService.findOne.mockResolvedValue({
        id: "queue-123",
        status: ExtractedDocumentQueueStatus.PENDING,
        document_file_id: "file-123",
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result).toBeNull();
      expect(incomingReadRepository.findByDocumentFileId).not.toHaveBeenCalled();
      expect(invalidationResponseRepository.findByQueueId).not.toHaveBeenCalled();
    });
  });
});