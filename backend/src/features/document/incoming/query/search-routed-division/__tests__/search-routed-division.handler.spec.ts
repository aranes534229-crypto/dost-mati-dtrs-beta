import { Test, type TestingModule } from "@nestjs/testing";
import { IncomingDocumentRoutingRepository } from "../../../repository/incoming-document-routing-repository";
import { SearchRoutedDivisionHandler } from "../search-routed-division.handler";
import { SearchRoutedDivisionQuery } from "../search-routed-division.query";

describe("SearchRoutedDivisionHandler", () => {
  let handler: SearchRoutedDivisionHandler;
  let routingRepository: { searchRoutedDivisions: jest.Mock };

  beforeEach(async () => {
    routingRepository = { searchRoutedDivisions: jest.fn().mockResolvedValue([]) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SearchRoutedDivisionHandler,
        { provide: IncomingDocumentRoutingRepository, useValue: routingRepository },
      ],
    }).compile();

    handler = module.get<SearchRoutedDivisionHandler>(SearchRoutedDivisionHandler);
  });

  const createQuery = (overrides: Partial<{
    incomingDocumentId: string;
    search: string;
  }> = {}) => {
    return new SearchRoutedDivisionQuery(
      overrides.incomingDocumentId ?? "doc-123",
      overrides.search ?? "test",
    );
  };

  describe("execute", () => {
    it("should delegate to routing repository searchRoutedDivisions", async () => {
      routingRepository.searchRoutedDivisions.mockResolvedValue([
        { routing_id: "routing-1", division_id: "division-1", division_name: "Division One" },
        { routing_id: "routing-2", division_id: "division-2", division_name: "Division Two" },
      ]);

      const query = createQuery();
      const result = await handler.execute(query);

      expect(routingRepository.searchRoutedDivisions).toHaveBeenCalledWith("doc-123", "test");
      expect(result).toEqual([
        { routing_id: "routing-1", division_id: "division-1", division_name: "Division One" },
        { routing_id: "routing-2", division_id: "division-2", division_name: "Division Two" },
      ]);
    });

    it("should return empty array when no results", async () => {
      routingRepository.searchRoutedDivisions.mockResolvedValue([]);

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result).toEqual([]);
    });

    it("should pass empty search term to repository", async () => {
      routingRepository.searchRoutedDivisions.mockResolvedValue([]);

      const query = createQuery({ search: "" });
      await handler.execute(query);

      expect(routingRepository.searchRoutedDivisions).toHaveBeenCalledWith("doc-123", "");
    });
  });
});