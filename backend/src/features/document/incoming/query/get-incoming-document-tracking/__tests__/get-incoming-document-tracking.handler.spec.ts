import { NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { DocumentFileRepository } from "../../../../document-file/repository/document-file.repository";
import { DocumentTrackingTokenService } from "../../../../document-file/service/document-tracking-token.service";
import { ExtractedDocumentQueueStatus } from "../../../../extracted-document-queue/entities/extracted-document-queue.entity";
import { ExtractedDocumentQueueRepository } from "../../../../extracted-document-queue/repository/extracted-document-queue.repository";
import { InvalidationResponseRepository } from "../../../../extracted-document-queue/repository/invalidation-response.repository";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentStatusRepository } from "../../../repository/incoming-document-status-history.repository";
import { GetIncomingDocumentTrackingHandler } from "../get-incoming-document-tracking.handler";
import { GetIncomingDocumentTrackingQuery } from "../get-incoming-document-tracking.query";

describe("GetIncomingDocumentTrackingHandler", () => {
  let handler: GetIncomingDocumentTrackingHandler;
  let fileRepository: { findById: jest.Mock };
  let incommingRepository: { findByDocumentFileId: jest.Mock };
  let queueRepository: { findQueueByDocumentFileId: jest.Mock };
  let invaldationResponseRepository: { findByQueueId: jest.Mock };
  let statusHistoryRepository: { findFirstStatusHistory: jest.Mock };
  let trackingService: { findByRawToken: jest.Mock };

  beforeEach(async () => {
    fileRepository = { findById: jest.fn().mockResolvedValue(null) };
    incommingRepository = { findByDocumentFileId: jest.fn().mockResolvedValue(null) };
    queueRepository = { findQueueByDocumentFileId: jest.fn().mockResolvedValue(null) };
    invaldationResponseRepository = { findByQueueId: jest.fn().mockResolvedValue(null) };
    statusHistoryRepository = {
      findFirstStatusHistory: jest.fn().mockResolvedValue(null),
    };
    trackingService = { findByRawToken: jest.fn().mockResolvedValue(null) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetIncomingDocumentTrackingHandler,
        { provide: DocumentFileRepository, useValue: fileRepository },
        { provide: IncomingDocumentsReadRepository, useValue: incommingRepository },
        { provide: ExtractedDocumentQueueRepository, useValue: queueRepository },
        {
          provide: InvalidationResponseRepository,
          useValue: invaldationResponseRepository,
        },
        { provide: IncomingDocumentStatusRepository, useValue: statusHistoryRepository },
        { provide: DocumentTrackingTokenService, useValue: trackingService },
      ],
    }).compile();

    handler = module.get<GetIncomingDocumentTrackingHandler>(
      GetIncomingDocumentTrackingHandler,
    );
  });

  const createQuery = (overrides: Partial<{ token: string }> = {}) => {
    return new GetIncomingDocumentTrackingQuery(overrides.token ?? "valid-token");
  };

  const mockTrackingToken = { documentFileId: "file-123" };
  const mockDocumentFile = {
    id: "file-123",
    file_name: "test-document.pdf",
    code: "DOC-001",
  };
  const mockQueue = {
    id: "queue-123",
    status: ExtractedDocumentQueueStatus.PENDING,
    created_at: new Date("2024-01-15"),
  };
  const mockIncomingDocument = {
    id: "doc-123",
    subject: "Test Subject",
    document_from: "Test From",
    recipient: "Test Recipient",
    date_received: "2024-01-15",
    status: "PENDING",
    updated_at: new Date("2024-01-15"),
  };
  const mockFirstStatusHistory = {
    status_from: "DRAFT",
    status_to: "PENDING",
    remarks: "Initial submission",
    created_at: new Date("2024-01-15"),
  };
  const mockInvalidationResponse = {
    response: "Document is invalid",
    created_at: new Date("2024-01-15"),
  };

  describe("execute", () => {
    beforeEach(() => {
      trackingService.findByRawToken.mockResolvedValue(mockTrackingToken);
    });

    describe("CASE 1: Queue status is PENDING", () => {
      it("should return queue tracking response when queue status is PENDING", async () => {
        fileRepository.findById.mockResolvedValue(mockDocumentFile);
        queueRepository.findQueueByDocumentFileId.mockResolvedValue(mockQueue);
        incommingRepository.findByDocumentFileId.mockResolvedValue(null);

        const query = createQuery();
        const result = await handler.execute(query);

        expect(trackingService.findByRawToken).toHaveBeenCalledWith("valid-token");
        expect(fileRepository.findById).toHaveBeenCalledWith("file-123");
        expect(queueRepository.findQueueByDocumentFileId).toHaveBeenCalledWith(
          "file-123",
        );
        expect(incommingRepository.findByDocumentFileId).toHaveBeenCalledWith("file-123");

        expect(result).toEqual({
          status: "queue",
          document_file: {
            id: "file-123",
            file_name: "test-document.pdf",
          },
          queue: {
            id: "queue-123",
            status: ExtractedDocumentQueueStatus.PENDING,
            created_at: expect.any(Date),
          },
        });
        expect(result.queue.created_at).toEqual(new Date("2024-01-15"));
      });

      it("should throw NotFoundException when document file not found", async () => {
        fileRepository.findById.mockResolvedValue(null);
        queueRepository.findQueueByDocumentFileId.mockResolvedValue(mockQueue);
        incommingRepository.findByDocumentFileId.mockResolvedValue(null);

        const query = createQuery();

        await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
        await expect(handler.execute(query)).rejects.toThrow(
          "This document is no longer available for tracking. Please contact the Provincial Engineering Office for assistance.",
        );
      });

      it("should not check incoming document when queue is PENDING", async () => {
        fileRepository.findById.mockResolvedValue(mockDocumentFile);
        queueRepository.findQueueByDocumentFileId.mockResolvedValue(mockQueue);

        const query = createQuery();
        await handler.execute(query);

        expect(incommingRepository.findByDocumentFileId).toHaveBeenCalledWith("file-123");
      });
    });

    describe("CASE 2: Queue status is INVALIDATED", () => {
      const invalidatedQueue = {
        ...mockQueue,
        status: ExtractedDocumentQueueStatus.INVALIDATED,
      };

      it("should return invalidated tracking response when queue status is INVALIDATED", async () => {
        fileRepository.findById.mockResolvedValue(mockDocumentFile);
        queueRepository.findQueueByDocumentFileId.mockResolvedValue(invalidatedQueue);
        incommingRepository.findByDocumentFileId.mockResolvedValue(null);
        invaldationResponseRepository.findByQueueId.mockResolvedValue(
          mockInvalidationResponse,
        );

        const query = createQuery();
        const result = await handler.execute(query);

        expect(invaldationResponseRepository.findByQueueId).toHaveBeenCalledWith(
          "queue-123",
        );
        expect(result).toEqual({
          status: "invalidated",
          document_file: {
            id: "file-123",
            file_name: "test-document.pdf",
          },
          invalidation_response: {
            response: "Document is invalid",
            created_at: expect.any(Date),
          },
        });
        expect(result.invalidation_response!.created_at).toEqual(new Date("2024-01-15"));
      });

      it("should return invalidated response with null invalidation_response when not found", async () => {
        fileRepository.findById.mockResolvedValue(mockDocumentFile);
        queueRepository.findQueueByDocumentFileId.mockResolvedValue(invalidatedQueue);
        incommingRepository.findByDocumentFileId.mockResolvedValue(null);
        invaldationResponseRepository.findByQueueId.mockResolvedValue(null);

        const query = createQuery();
        const result = await handler.execute(query);

        expect(result).toEqual({
          status: "invalidated",
          document_file: {
            id: "file-123",
            file_name: "test-document.pdf",
          },
          invalidation_response: null,
        });
      });

      it("should throw NotFoundException when document file not found for invalidated queue", async () => {
        fileRepository.findById.mockResolvedValue(null);
        queueRepository.findQueueByDocumentFileId.mockResolvedValue(invalidatedQueue);
        incommingRepository.findByDocumentFileId.mockResolvedValue(null);

        const query = createQuery();

        await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
        await expect(handler.execute(query)).rejects.toThrow(
          "This document is no longer available for tracking. Please contact the Provincial Engineering Office for assistance.",
        );
      });
    });

    describe("CASE 3: Incoming document exists (APPROVED or direct admin upload)", () => {
      it("should return incoming tracking response with full details", async () => {
        fileRepository.findById.mockResolvedValue(mockDocumentFile);
        queueRepository.findQueueByDocumentFileId.mockResolvedValue({
          ...mockQueue,
          status: ExtractedDocumentQueueStatus.APPROVED,
        });
        incommingRepository.findByDocumentFileId.mockResolvedValue(mockIncomingDocument);
        statusHistoryRepository.findFirstStatusHistory.mockResolvedValue(
          mockFirstStatusHistory,
        );

        const query = createQuery();
        const result = await handler.execute(query);

        expect(statusHistoryRepository.findFirstStatusHistory).toHaveBeenCalledWith(
          "doc-123",
        );
        expect(result).toEqual({
          status: "incoming",
          document_file: {
            id: "file-123",
            file_name: "test-document.pdf",
            code: "DOC-001",
          },
          incoming_document: {
            id: "doc-123",
            subject: "Test Subject",
            document_from: "Test From",
            recipient: "Test Recipient",
            date_received: "2024-01-15",
            status: "PENDING",
            updated_at: expect.any(Date),
          },
          first_status_history: {
            status_from: "DRAFT",
            status_to: "PENDING",
            remarks: "Initial submission",
            created_at: expect.any(Date),
          },
        });
        expect(result.incoming_document.updated_at).toEqual(new Date("2024-01-15"));
        expect(result.first_status_history!.created_at).toEqual(new Date("2024-01-15"));
      });

      it("should return incoming tracking response with null first_status_history when not found", async () => {
        fileRepository.findById.mockResolvedValue(mockDocumentFile);
        queueRepository.findQueueByDocumentFileId.mockResolvedValue({
          ...mockQueue,
          status: ExtractedDocumentQueueStatus.APPROVED,
        });
        incommingRepository.findByDocumentFileId.mockResolvedValue(mockIncomingDocument);
        statusHistoryRepository.findFirstStatusHistory.mockResolvedValue(null);

        const query = createQuery();
        const result = await handler.execute(query);

        expect(result.first_status_history).toBeNull();
      });

      it("should throw NotFoundException when document file not found for incoming document", async () => {
        fileRepository.findById.mockResolvedValue(null);
        queueRepository.findQueueByDocumentFileId.mockResolvedValue({
          ...mockQueue,
          status: ExtractedDocumentQueueStatus.APPROVED,
        });
        incommingRepository.findByDocumentFileId.mockResolvedValue(mockIncomingDocument);

        const query = createQuery();

        await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
        await expect(handler.execute(query)).rejects.toThrow(
          "This document is no longer available for tracking. Please contact the Provincial Engineering Office for assistance.",
        );
      });
    });

    describe("Error cases", () => {
      it("should throw NotFoundException when tracking token is invalid", async () => {
        trackingService.findByRawToken.mockRejectedValue(
          new NotFoundException("This tracking link is invalid or no longer available."),
        );

        const query = createQuery({ token: "invalid-token" });

        await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
      });

      it("should throw NotFoundException when no tracking record found (no queue, no incoming document)", async () => {
        fileRepository.findById.mockResolvedValue(mockDocumentFile);
        queueRepository.findQueueByDocumentFileId.mockResolvedValue(null);
        incommingRepository.findByDocumentFileId.mockResolvedValue(null);

        const query = createQuery();

        await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
        await expect(handler.execute(query)).rejects.toThrow(
          "No tracking record found for this document.",
        );
      });

      it("should throw NotFoundException when document file not found even if queue is null", async () => {
        fileRepository.findById.mockResolvedValue(null);
        queueRepository.findQueueByDocumentFileId.mockResolvedValue(null);
        incommingRepository.findByDocumentFileId.mockResolvedValue(null);

        const query = createQuery();

        await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
        await expect(handler.execute(query)).rejects.toThrow(
          "This document is no longer available for tracking. Please contact the Provincial Engineering Office for assistance.",
        );
      });
    });

    describe("Other queue statuses", () => {
      it("should return incoming response when queue status is APPROVED and incoming document exists", async () => {
        fileRepository.findById.mockResolvedValue(mockDocumentFile);
        queueRepository.findQueueByDocumentFileId.mockResolvedValue({
          ...mockQueue,
          status: ExtractedDocumentQueueStatus.APPROVED,
        });
        incommingRepository.findByDocumentFileId.mockResolvedValue(mockIncomingDocument);
        statusHistoryRepository.findFirstStatusHistory.mockResolvedValue(null);

        const query = createQuery();
        const result = await handler.execute(query);

        expect(result.status).toBe("incoming");
      });

      it("should return incoming response when queue status is REJECTED and incoming document exists", async () => {
        fileRepository.findById.mockResolvedValue(mockDocumentFile);
        queueRepository.findQueueByDocumentFileId.mockResolvedValue({
          ...mockQueue,
          status: ExtractedDocumentQueueStatus.REJECTED,
        });
        incommingRepository.findByDocumentFileId.mockResolvedValue(mockIncomingDocument);
        statusHistoryRepository.findFirstStatusHistory.mockResolvedValue(null);

        const query = createQuery();
        const result = await handler.execute(query);

        expect(result.status).toBe("incoming");
      });
    });
  });
});
