import { ForbiddenException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { PaginatedResponse } from "../../../../../common/pagination/paginated-response";
import { DivisionIncomingDocumentResponseDto } from "../../dto/division-incoming-document-response.dto";
import { IncomingDocumentRoutingRepository } from "../../../repository/incoming-document-routing-repository";
import { FindDivisionIncomingDocumentsHandler } from "../find-division-incoming-documents.handler";
import { FindDivisionIncomingDocumentsQuery } from "../find-division-incoming-documents.query";

describe("FindDivisionIncomingDocumentsHandler", () => {
  let handler: FindDivisionIncomingDocumentsHandler;
  let routingRepository: { findAllByDivision: jest.Mock };

  beforeEach(async () => {
    routingRepository = {
      findAllByDivision: jest.fn().mockResolvedValue({
        data: [],
        nextCursor: null,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FindDivisionIncomingDocumentsHandler,
        { provide: IncomingDocumentRoutingRepository, useValue: routingRepository },
      ],
    }).compile();

    handler = module.get<FindDivisionIncomingDocumentsHandler>(FindDivisionIncomingDocumentsHandler);
  });

  const createQuery = (overrides: Partial<{
    division_id?: string | undefined;
    filters: {
      limit: number;
      search: string;
      status: string;
      startDate: string;
      endDate: string;
      cursor: string;
      sort: string;
    };
  }> = {}) => {
    // Only provide default if division_id is not explicitly set (including undefined)
    const divisionId = Object.prototype.hasOwnProperty.call(overrides, 'division_id')
      ? overrides.division_id
      : "division-123";

    return new FindDivisionIncomingDocumentsQuery(
      divisionId,
      overrides.filters ?? {
        limit: 20,
        search: undefined,
        status: undefined,
        startDate: undefined,
        endDate: undefined,
        cursor: undefined,
        sort: undefined,
      },
    );
  };

  const createMockRouting = (overrides: Partial<{
    id: string;
    routed_at: Date;
    incoming_document: any;
  }> = {}) => ({
    id: overrides.id ?? "routing-123",
    routed_at: overrides.routed_at ?? new Date("2024-01-15"),
    incoming_document: overrides.incoming_document ?? {
      id: "doc-123",
      subject: "Test Subject",
      status: "PENDING",
      document_file: {
        id: "file-123",
        code: "INC-2024-0001",
      },
    },
  });

  describe("execute", () => {
    it("should throw ForbiddenException when division_id is not provided", async () => {
      const query = createQuery({ division_id: undefined });
      await expect(handler.execute(query)).rejects.toThrow(ForbiddenException);
      await expect(handler.execute(query)).rejects.toThrow("Only users assigned to a division can access this resource.");
    });

    it("should return paginated response with mapped DTOs", async () => {
      const mockRouting = createMockRouting();
      routingRepository.findAllByDivision.mockResolvedValue({
        data: [mockRouting],
        nextCursor: "cursor-123",
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(routingRepository.findAllByDivision).toHaveBeenCalledWith("division-123", query.filters);
      expect(result).toEqual({
        data: expect.arrayContaining([
          expect.objectContaining({
            id: "doc-123",
            code: "INC-2024-0001",
            subject: "Test Subject",
            status: "PENDING",
            routed_at: mockRouting.routed_at,
          }),
        ]),
        nextCursor: "cursor-123",
      });
    });

    it("should handle empty results", async () => {
      routingRepository.findAllByDivision.mockResolvedValue({
        data: [],
        nextCursor: null,
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result).toEqual({ data: [], nextCursor: null });
    });
  });
});