import { Test, type TestingModule } from "@nestjs/testing";
import { PaginatedResponse } from "../../../../../common/pagination/paginated-response";
import { IncomingDocumentResponseDto } from "../../dto/incoming-document-response.dto";
import { IncomingDocumentEntity } from "../../../entities/incoming-document-entity";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { FindIncomingDocumentsHandler } from "../find-incoming-documents.handler";
import { FindIncomingDocumentsQuery } from "../find-incoming-documents.query";

describe("FindIncomingDocumentsHandler", () => {
  let handler: FindIncomingDocumentsHandler;
  let incomingReadRepository: { findAllWithRelation: jest.Mock };

  beforeEach(async () => {
    incomingReadRepository = {
      findAllWithRelation: jest.fn().mockResolvedValue({
        data: [],
        nextCursor: null,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FindIncomingDocumentsHandler,
        { provide: IncomingDocumentsReadRepository, useValue: incomingReadRepository },
      ],
    }).compile();

    handler = module.get<FindIncomingDocumentsHandler>(FindIncomingDocumentsHandler);
  });

  const createQuery = (overrides: Partial<{
    filters: {
      limit: number;
      search: string;
      status: string;
      dateField: string;
      startDate: string;
      endDate: string;
      cursor: string;
      sort: string;
    };
  }> = {}) => {
    return new FindIncomingDocumentsQuery(
      overrides.filters ?? {
        limit: 20,
        search: undefined,
        status: undefined,
        dateField: undefined,
        startDate: undefined,
        endDate: undefined,
        cursor: undefined,
        sort: undefined,
      },
    );
  };

  const createMockDocument = (overrides: Partial<{
    id: string;
    document_file_id: string;
    subject: string;
    document_from: string;
    recipient: string;
    date_received: string;
    status: string;
    summary: string;
    tracking_sequence: number;
    updated_at: Date;
    created_at: Date;
    document_file: any;
  }> = {}) => ({
    id: overrides.id ?? "doc-123",
    document_file_id: overrides.document_file_id ?? "file-123",
    subject: overrides.subject ?? "Test Subject",
    document_from: overrides.document_from ?? "Test From",
    recipient: overrides.recipient ?? "Test To",
    date_received: overrides.date_received ?? "2024-01-15",
    status: overrides.status ?? "PENDING",
    summary: overrides.summary ?? "Test summary",
    tracking_sequence: overrides.tracking_sequence ?? 1,
    updated_at: overrides.updated_at ?? new Date("2024-01-15"),
    created_at: overrides.created_at ?? new Date("2024-01-15"),
    document_file: overrides.document_file ?? {
      id: "file-123",
      file_name: "test.pdf",
      object_key: "incoming/2024/01/test.pdf",
      code: "INC-2024-0001",
      uploader_id: "user-123",
      uploader: { full_name: "Test User" },
    },
  });

  describe("execute", () => {
    it("should return paginated response with mapped DTOs", async () => {
      const mockDoc = createMockDocument();
      incomingReadRepository.findAllWithRelation.mockResolvedValue({
        data: [mockDoc],
        nextCursor: "cursor-123",
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(incomingReadRepository.findAllWithRelation).toHaveBeenCalledWith(query.filters);
      expect(result).toEqual({
        data: expect.arrayContaining([
          expect.objectContaining({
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
          }),
        ]),
        nextCursor: "cursor-123",
      });
    });

    it("should handle empty results", async () => {
      incomingReadRepository.findAllWithRelation.mockResolvedValue({
        data: [],
        nextCursor: null,
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result).toEqual({ data: [], nextCursor: null });
    });

    it("should map uploader_name to null when uploader is missing", async () => {
      const mockDoc = createMockDocument({
        document_file: {
          id: "file-123",
          file_name: "test.pdf",
          object_key: "incoming/2024/01/test.pdf",
          code: "INC-2024-0001",
          uploader_id: "user-123",
          uploader: null,
        },
      });
      incomingReadRepository.findAllWithRelation.mockResolvedValue({
        data: [mockDoc],
        nextCursor: null,
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result.data[0].uploader_name).toBeNull();
    });
  });
});