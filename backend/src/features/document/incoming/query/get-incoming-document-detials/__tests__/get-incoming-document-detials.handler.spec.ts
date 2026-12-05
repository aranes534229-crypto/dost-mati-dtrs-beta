import { NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { IncomingDocumentDetailsDto } from "../../dto/incoming-document-details.dto";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { GetIncomingDocumentDetailsHandler } from "../get-incoming-document-detials.handler";
import { GetIncomingDocumentDetailsQuery } from "../get-incoming-document-details.query";

describe("GetIncomingDocumentDetailsHandler", () => {
  let handler: GetIncomingDocumentDetailsHandler;
  let incomingReadRepository: { findByIdWithFullDetails: jest.Mock };

  beforeEach(async () => {
    incomingReadRepository = {
      findByIdWithFullDetails: jest.fn().mockResolvedValue(null),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetIncomingDocumentDetailsHandler,
        { provide: IncomingDocumentsReadRepository, useValue: incomingReadRepository },
      ],
    }).compile();

    handler = module.get<GetIncomingDocumentDetailsHandler>(GetIncomingDocumentDetailsHandler);
  });

  const createQuery = (overrides: Partial<{
    id: string;
  }> = {}) => {
    return new GetIncomingDocumentDetailsQuery(
      overrides.id ?? "doc-123",
    );
  };

  const createMockResult = (overrides: Partial<{
    document: any;
    assignedDivisionCount: number;
  }> = {}) => ({
    document: overrides.document ?? {
      id: "doc-123",
      document_file_id: "file-123",
      tracking_sequence: 1,
      subject: "Test Subject",
      document_from: "Test From",
      recipient: "Test To",
      date_received: "2024-01-15",
      status: "PENDING",
      summary: "Test summary",
      updated_at: new Date("2024-01-15"),
      created_at: new Date("2024-01-15"),
      document_file: {
        id: "file-123",
        file_name: "test.pdf",
        object_key: "incoming/2024/01/test.pdf",
        code: "INC-2024-0001",
        uploader_id: "user-123",
        uploader: { full_name: "Test User" },
      },
      assignment_counts: {
        total: "5",
        ongoing: "2",
        complete: "3",
      },
    },
    assignedDivisionCount: overrides.assignedDivisionCount ?? 3,
  });

  describe("execute", () => {
    it("should return mapped document details", async () => {
      const mockResult = createMockResult();
      incomingReadRepository.findByIdWithFullDetails.mockResolvedValue(mockResult);

      const query = createQuery();
      const result = await handler.execute(query);

      expect(incomingReadRepository.findByIdWithFullDetails).toHaveBeenCalledWith("doc-123");
      expect(result).toEqual(expect.objectContaining({
        id: "doc-123",
        document_file_id: "file-123",
        file_name: "test.pdf",
        object_key: "incoming/2024/01/test.pdf",
        code: "INC-2024-0001",
        tracking_sequence: 1,
        subject: "Test Subject",
        document_from: "Test From",
        recipient: "Test To",
        date_received: "2024-01-15",
        status: "PENDING",
        summary: "Test summary",
        uploader_id: "user-123",
        uploader_name: "Test User",
        assignments: 5,
        in_progress_assignment_count: 2,
        action_taken_count: 3,
        assigned_division_count: 3,
      }));
    });

    it("should throw NotFoundException when document not found", async () => {
      incomingReadRepository.findByIdWithFullDetails.mockResolvedValue(null);

      const query = createQuery();
      await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(query)).rejects.toThrow("Incoming document not found");
    });

    it("should handle null assignment counts", async () => {
      const mockResult = createMockResult({
        document: {
          ...createMockResult().document,
          assignment_counts: null,
        },
      });
      incomingReadRepository.findByIdWithFullDetails.mockResolvedValue(mockResult);

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result.assignments).toBe(0);
      expect(result.in_progress_assignment_count).toBe(0);
      expect(result.action_taken_count).toBe(0);
    });

    it("should handle null uploader", async () => {
      const mockResult = createMockResult({
        document: {
          ...createMockResult().document,
          document_file: {
            ...createMockResult().document.document_file,
            uploader: null,
          },
        },
      });
      incomingReadRepository.findByIdWithFullDetails.mockResolvedValue(mockResult);

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result.uploader_name).toBeNull();
    });
  });
});