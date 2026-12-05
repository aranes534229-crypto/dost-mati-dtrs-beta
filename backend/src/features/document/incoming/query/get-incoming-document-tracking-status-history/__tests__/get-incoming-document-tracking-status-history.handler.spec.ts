import { NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { PaginatedResponse } from "../../../../../common/pagination/paginated-response";
import { DocumentTrackingTokenService } from "../../../../document-file/service/document-tracking-token.service";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentStatusRepository } from "../../../repository/incoming-document-status-history.repository";
import { GetIncomingDocumentTrackingStatusHistoriesHandler } from "../get-incoming-document-tracking-status-history.handler";
import { GetIncomingDocumentTrackingStatusHistoriesQuery } from "../get-incoming-document-tracking-status-history.query";
import { IncomingDocumentStatusHistoryResponseDto } from "../../../dto/find-incoming-document-status-response.dto";

describe("GetIncomingDocumentTrackingStatusHistoriesHandler", () => {
  let handler: GetIncomingDocumentTrackingStatusHistoriesHandler;
  let trackingService: { findByRawToken: jest.Mock };
  let incomingRepository: { findByDocumentFileId: jest.Mock };
  let statusHistoryRepository: { findAllForTracking: jest.Mock };

  beforeEach(async () => {
    trackingService = { findByRawToken: jest.fn().mockResolvedValue(null) };
    incomingRepository = { findByDocumentFileId: jest.fn().mockResolvedValue(null) };
    statusHistoryRepository = { findAllForTracking: jest.fn().mockResolvedValue({ data: [], nextCursor: null }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetIncomingDocumentTrackingStatusHistoriesHandler,
        { provide: DocumentTrackingTokenService, useValue: trackingService },
        { provide: IncomingDocumentsReadRepository, useValue: incomingRepository },
        { provide: IncomingDocumentStatusRepository, useValue: statusHistoryRepository },
      ],
    }).compile();

    handler = module.get<GetIncomingDocumentTrackingStatusHistoriesHandler>(
      GetIncomingDocumentTrackingStatusHistoriesHandler,
    );
  });

  const createQuery = (overrides: Partial<{
    token: string;
    filters: { limit: number; cursor?: string };
  }> = {}) => {
    return new GetIncomingDocumentTrackingStatusHistoriesQuery(
      overrides.token ?? "valid-token",
      overrides.filters ?? { limit: 20, cursor: undefined },
    );
  };

  const mockTrackingToken = { documentFileId: "file-123" };
  const mockIncomingDocument = { id: "doc-123" };
  const mockStatusHistoryEntity = {
    id: "history-1",
    incoming_document_id: "doc-123",
    status_from: "DRAFT" as const,
    status_to: "PENDING" as const,
    remarks: "Initial submission",
    created_at: new Date("2024-01-15"),
  };
  const mockStatusHistoryEntity2 = {
    id: "history-2",
    incoming_document_id: "doc-123",
    status_from: "PENDING" as const,
    status_to: "APPROVED" as const,
    remarks: "Approved by admin",
    created_at: new Date("2024-01-16"),
  };

  describe("execute", () => {
    beforeEach(() => {
      trackingService.findByRawToken.mockResolvedValue(mockTrackingToken);
      incomingRepository.findByDocumentFileId.mockResolvedValue(mockIncomingDocument);
    });

    it("should validate tracking token and return paginated status histories", async () => {
      const mockPaginatedResponse: PaginatedResponse<typeof mockStatusHistoryEntity> = {
        data: [mockStatusHistoryEntity, mockStatusHistoryEntity2],
        nextCursor: "next-cursor-123",
      };
      statusHistoryRepository.findAllForTracking.mockResolvedValue(mockPaginatedResponse);

      const query = createQuery();
      const result = await handler.execute(query);

      expect(trackingService.findByRawToken).toHaveBeenCalledWith("valid-token");
      expect(incomingRepository.findByDocumentFileId).toHaveBeenCalledWith("file-123");
      expect(statusHistoryRepository.findAllForTracking).toHaveBeenCalledWith(
        "doc-123",
        20,
        undefined,
      );

      expect(result).toEqual({
        data: expect.arrayContaining([
          expect.objectContaining({
            id: "history-1",
            incoming_document_id: "doc-123",
            status_from: "DRAFT",
            status_to: "PENDING",
            remarks: "Initial submission",
            created_at: expect.any(Date),
          }),
          expect.objectContaining({
            id: "history-2",
            incoming_document_id: "doc-123",
            status_from: "PENDING",
            status_to: "APPROVED",
            remarks: "Approved by admin",
            created_at: expect.any(Date),
          }),
        ]),
        nextCursor: "next-cursor-123",
      });

      // Verify each item is an instance of IncomingDocumentStatusHistoryResponseDto
      expect(result.data).toHaveLength(2);
      expect(result.data[0]).toBeInstanceOf(IncomingDocumentStatusHistoryResponseDto);
      expect(result.data[1]).toBeInstanceOf(IncomingDocumentStatusHistoryResponseDto);
    });

    it("should pass filters (limit and cursor) to the repository", async () => {
      statusHistoryRepository.findAllForTracking.mockResolvedValue({ data: [], nextCursor: null });

      const query = createQuery({
        filters: { limit: 10, cursor: "cursor-abc" },
      });

      await handler.execute(query);

      expect(statusHistoryRepository.findAllForTracking).toHaveBeenCalledWith(
        "doc-123",
        10,
        "cursor-abc",
      );
    });

    it("should return empty data array when no status histories found", async () => {
      statusHistoryRepository.findAllForTracking.mockResolvedValue({ data: [], nextCursor: null });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result.data).toEqual([]);
      expect(result.nextCursor).toBeNull();
    });

    it("should throw NotFoundException when tracking token is invalid", async () => {
      trackingService.findByRawToken.mockRejectedValue(
        new NotFoundException("This tracking link is invalid or no longer available.")
      );

      const query = createQuery({ token: "invalid-token" });

      await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
    });

    it("should throw NotFoundException when incoming document not found for tracking token", async () => {
      incomingRepository.findByDocumentFileId.mockResolvedValue(null);

      const query = createQuery();

      await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(query)).rejects.toThrow(
        "No incoming document found for this tracking link."
      );
    });

    it("should map status history entities to DTOs correctly", async () => {
      const mockPaginatedResponse = {
        data: [mockStatusHistoryEntity],
        nextCursor: null,
      };
      statusHistoryRepository.findAllForTracking.mockResolvedValue(mockPaginatedResponse);

      const query = createQuery();
      const result = await handler.execute(query);

      const dto = result.data[0];
      expect(dto.id).toBe("history-1");
      expect(dto.incoming_document_id).toBe("doc-123");
      expect(dto.status_from).toBe("DRAFT");
      expect(dto.status_to).toBe("PENDING");
      expect(dto.remarks).toBe("Initial submission");
      expect(dto.created_at).toEqual(new Date("2024-01-15"));
    });

    it("should handle null remarks correctly", async () => {
      const entityWithNullRemarks = {
        ...mockStatusHistoryEntity,
        remarks: null,
      };
      statusHistoryRepository.findAllForTracking.mockResolvedValue({
        data: [entityWithNullRemarks],
        nextCursor: null,
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result.data[0].remarks).toBeNull();
    });

    it("should pass nextCursor through unchanged", async () => {
      statusHistoryRepository.findAllForTracking.mockResolvedValue({
        data: [mockStatusHistoryEntity],
        nextCursor: "encoded-cursor-xyz",
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result.nextCursor).toBe("encoded-cursor-xyz");
    });

    it("should forward NotFoundException from findByRawToken", async () => {
      trackingService.findByRawToken.mockRejectedValue(new NotFoundException("Token expired"));

      const query = createQuery();

      await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(query)).rejects.toThrow("Token expired");
    });
  });
});