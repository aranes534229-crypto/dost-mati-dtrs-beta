import { Test, type TestingModule } from "@nestjs/testing";
import { PaginatedResponse } from "../../../../../common/pagination/paginated-response";
import { IncomingDocumentActivityResponseDto } from "../../dto/incoming-document-activity-response.dto";
import { IncomingDocumentActivityEntity } from "../../../entities/incoming-document-activity.entity";
import { IncomingDocumentActivityRepository } from "../../../repository/incoming-document-activity.repository";
import { FindIncomingDocumentActivitiesHandler } from "../find-incoming-documtn-activities.handler";
import { FindIncomingDocumentActivitiesQuery } from "../find-incoming-documtn-activities.query";

describe("FindIncomingDocumentActivitiesHandler", () => {
  let handler: FindIncomingDocumentActivitiesHandler;
  let activityRepository: { findAllByIncomingDocumentId: jest.Mock };

  beforeEach(async () => {
    activityRepository = {
      findAllByIncomingDocumentId: jest.fn().mockResolvedValue({
        data: [],
        nextCursor: null,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FindIncomingDocumentActivitiesHandler,
        { provide: IncomingDocumentActivityRepository, useValue: activityRepository },
      ],
    }).compile();

    handler = module.get<FindIncomingDocumentActivitiesHandler>(FindIncomingDocumentActivitiesHandler);
  });

  const createQuery = (overrides: Partial<{
    incomingDocumentId: string;
    filters: {
      limit: number;
      cursor: string;
    };
  }> = {}) => {
    return new FindIncomingDocumentActivitiesQuery(
      overrides.incomingDocumentId ?? "doc-123",
      overrides.filters ?? {
        limit: 20,
        cursor: undefined,
      },
    );
  };

  const createMockActivity = (overrides: Partial<{
    id: string;
    incomingDocumentId: string;
    actorId: string;
    actor: { full_name: string } | null | undefined;
    activityType: string;
    description: string;
    metadata: Record<string, any>;
    createdAt: Date;
  }> = {}) => ({
    id: overrides.id ?? "activity-123",
    incomingDocumentId: overrides.incomingDocumentId ?? "doc-123",
    actorId: overrides.actorId ?? "user-123",
    actor: overrides.actor !== undefined ? overrides.actor : { full_name: "Test User" },
    activityType: overrides.activityType ?? "STATUS_UPDATED",
    description: overrides.description ?? "Status changed",
    metadata: overrides.metadata ?? {},
    createdAt: overrides.createdAt ?? new Date("2024-01-15"),
  });

  describe("execute", () => {
    it("should return paginated response with mapped DTOs", async () => {
      const mockActivity = createMockActivity();
      activityRepository.findAllByIncomingDocumentId.mockResolvedValue({
        data: [mockActivity],
        nextCursor: "cursor-123",
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(activityRepository.findAllByIncomingDocumentId).toHaveBeenCalledWith("doc-123", query.filters);
      expect(result).toEqual({
        data: expect.arrayContaining([
          expect.objectContaining({
            id: "activity-123",
            incoming_document_id: "doc-123",
            actor_id: "user-123",
            actor_name: "Test User",
            activity_type: "STATUS_UPDATED",
            description: "Status changed",
            metadata: {},
            created_at: mockActivity.createdAt,
          }),
        ]),
        nextCursor: "cursor-123",
      });
    });

    it("should handle empty results", async () => {
      activityRepository.findAllByIncomingDocumentId.mockResolvedValue({
        data: [],
        nextCursor: null,
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result).toEqual({ data: [], nextCursor: null });
    });

    it("should map actor_name to null when actor is missing", async () => {
      const mockActivity = createMockActivity({ actor: null });
      activityRepository.findAllByIncomingDocumentId.mockResolvedValue({
        data: [mockActivity],
        nextCursor: null,
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result.data[0].actor_name).toBeNull();
    });
  });
});