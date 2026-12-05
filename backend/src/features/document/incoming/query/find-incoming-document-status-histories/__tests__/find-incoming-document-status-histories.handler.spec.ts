import { Test, type TestingModule } from "@nestjs/testing";
import { PaginatedResponse } from "../../../../../common/pagination/paginated-response";
import { IncomingDocumentStatusRepository } from "../../../repository/incoming-document-status-history.repository";
import { FindIncomingDocumentStatusHistoriesHandler } from "../find-incoming-document-status-histories.handler";
import { FindIncomingDocumentStatusHistoriesQuery } from "../find-incoming-document-status-histories.query";

describe("FindIncomingDocumentStatusHistoriesHandler", () => {
  let handler: FindIncomingDocumentStatusHistoriesHandler;
  let statusRepository: { findAllByIncomingDocumentId: jest.Mock };

  beforeEach(async () => {
    statusRepository = {
      findAllByIncomingDocumentId: jest.fn().mockResolvedValue({
        data: [],
        nextCursor: null,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FindIncomingDocumentStatusHistoriesHandler,
        { provide: IncomingDocumentStatusRepository, useValue: statusRepository },
      ],
    }).compile();

    handler = module.get<FindIncomingDocumentStatusHistoriesHandler>(FindIncomingDocumentStatusHistoriesHandler);
  });

  const createQuery = (overrides: Partial<{
    incomingDocumentId: string;
    filters: {
      limit: number;
      cursor: string;
    };
  }> = {}) => {
    return new FindIncomingDocumentStatusHistoriesQuery(
      overrides.incomingDocumentId ?? "doc-123",
      overrides.filters ?? {
        limit: 20,
        cursor: undefined,
      },
    );
  };

  // We need to see the actual handler implementation to know the exact return type
  // For now, testing basic delegation
  describe("execute", () => {
    it("should delegate to status repository", async () => {
      const query = createQuery();
      await handler.execute(query);

      expect(statusRepository.findAllByIncomingDocumentId).toHaveBeenCalledWith("doc-123", query.filters);
    });
  });
});