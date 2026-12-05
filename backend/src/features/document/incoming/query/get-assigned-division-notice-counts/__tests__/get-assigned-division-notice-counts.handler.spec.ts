import { Test, type TestingModule } from "@nestjs/testing";
import { IncomingDocumentRoutingRepository } from "../../../repository/incoming-document-routing-repository";
import { GetAssignedDivisionNoticeCountsHandler } from "../get-assigned-division-notice-counts.handler";
import { GetAssignedDivisionNoticeCountsQuery } from "../get-assigned-division-notice-counts.query";

describe("GetAssignedDivisionNoticeCountsHandler", () => {
  let handler: GetAssignedDivisionNoticeCountsHandler;
  let routingRepository: { findAssignedDivisionNoticeCountsByIncomingId: jest.Mock };

  beforeEach(async () => {
    routingRepository = {
      findAssignedDivisionNoticeCountsByIncomingId: jest.fn().mockResolvedValue([]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetAssignedDivisionNoticeCountsHandler,
        { provide: IncomingDocumentRoutingRepository, useValue: routingRepository },
      ],
    }).compile();

    handler = module.get<GetAssignedDivisionNoticeCountsHandler>(GetAssignedDivisionNoticeCountsHandler);
  });

  const createQuery = (overrides: Partial<{
    incomingDocumentId: string;
  }> = {}) => {
    return new GetAssignedDivisionNoticeCountsQuery(
      overrides.incomingDocumentId ?? "doc-123",
    );
  };

  describe("execute", () => {
    it("should return mapped division notice counts", async () => {
      routingRepository.findAssignedDivisionNoticeCountsByIncomingId.mockResolvedValue([
        {
          routing_id: "routing-1",
          division_id: "division-1",
          division_name: "Division One",
          total_assignments: "5",
          action_taken_count: "3",
        },
        {
          routing_id: "routing-2",
          division_id: "division-2",
          division_name: "Division Two",
          total_assignments: "2",
          action_taken_count: "1",
        },
      ]);

      const query = createQuery();
      const result = await handler.execute(query);

      expect(routingRepository.findAssignedDivisionNoticeCountsByIncomingId).toHaveBeenCalledWith("doc-123");
      expect(result).toEqual([
        {
          routing_id: "routing-1",
          division_id: "division-1",
          division_name: "Division One",
          total_assignments: 5,
          action_taken_count: 3,
        },
        {
          routing_id: "routing-2",
          division_id: "division-2",
          division_name: "Division Two",
          total_assignments: 2,
          action_taken_count: 1,
        },
      ]);
    });

    it("should convert string counts to numbers", async () => {
      routingRepository.findAssignedDivisionNoticeCountsByIncomingId.mockResolvedValue([
        {
          routing_id: "routing-1",
          division_id: "division-1",
          division_name: "Division One",
          total_assignments: "10",
          action_taken_count: "5",
        },
      ]);

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result[0].total_assignments).toBe(10);
      expect(result[0].action_taken_count).toBe(5);
    });

    it("should handle empty results", async () => {
      routingRepository.findAssignedDivisionNoticeCountsByIncomingId.mockResolvedValue([]);

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result).toEqual([]);
    });
  });
});