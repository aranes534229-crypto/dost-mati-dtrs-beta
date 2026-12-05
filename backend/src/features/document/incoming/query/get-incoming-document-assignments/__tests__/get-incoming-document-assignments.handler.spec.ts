import { Test, type TestingModule } from "@nestjs/testing";
import { PaginatedResponse } from "../../../../../common/pagination/paginated-response";
import { toIncomingDocumentAssignmentResponse } from "../../../mapper/incoming-document-assignment-mapper";
import { IncomingDocumentAssignmentsReadRepository } from "../../../repository/incoming-document-assignment-repository/incoming-document-assignment.read.repository";
import { GetIncomingDocumentAssignmentsHandler } from "../get-incoming-document-assignments.handler";
import { GetIncomingDocumentAssignmentsQuery } from "../get-incoming-document-assignments.query";

jest.mock("../../../mapper/incoming-document-assignment-mapper", () => ({
  toIncomingDocumentAssignmentResponse: jest.fn((a) => ({
    id: a.id,
    notice_of_action: a.notice_of_action,
  })),
}));

describe("GetIncomingDocumentAssignmentsHandler", () => {
  let handler: GetIncomingDocumentAssignmentsHandler;
  let assignmentReadRepository: { findAllByIncomingDocumentId: jest.Mock };

  beforeEach(async () => {
    assignmentReadRepository = {
      findAllByIncomingDocumentId: jest.fn().mockResolvedValue({
        data: [],
        nextCursor: null,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetIncomingDocumentAssignmentsHandler,
        { provide: IncomingDocumentAssignmentsReadRepository, useValue: assignmentReadRepository },
      ],
    }).compile();

    handler = module.get<GetIncomingDocumentAssignmentsHandler>(GetIncomingDocumentAssignmentsHandler);
  });

  const createQuery = (overrides: Partial<{
    incomingDocumentId: string;
    filters: {
      limit: number;
      search: string;
      status: string;
      officeType: string;
      cursor: string;
      sort: string;
    };
  }> = {}) => {
    return new GetIncomingDocumentAssignmentsQuery(
      overrides.incomingDocumentId ?? "doc-123",
      overrides.filters ?? {
        limit: 20,
        search: undefined,
        status: undefined,
        officeType: undefined,
        cursor: undefined,
        sort: undefined,
      },
    );
  };

  describe("execute", () => {
    it("should return paginated response with mapped assignments", async () => {
      const mockAssignments = [
        { id: "assignment-1", notice_of_action: "Review" },
        { id: "assignment-2", notice_of_action: "Approve" },
      ];
      assignmentReadRepository.findAllByIncomingDocumentId.mockResolvedValue({
        data: mockAssignments,
        nextCursor: "cursor-123",
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(assignmentReadRepository.findAllByIncomingDocumentId).toHaveBeenCalledWith("doc-123", query.filters);
      expect(toIncomingDocumentAssignmentResponse).toHaveBeenCalledTimes(2);
      expect(result).toEqual({
        data: [
          { id: "assignment-1", notice_of_action: "Review" },
          { id: "assignment-2", notice_of_action: "Approve" },
        ],
        nextCursor: "cursor-123",
      });
    });

    it("should handle empty results", async () => {
      assignmentReadRepository.findAllByIncomingDocumentId.mockResolvedValue({
        data: [],
        nextCursor: null,
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result).toEqual({ data: [], nextCursor: null });
    });
  });
});