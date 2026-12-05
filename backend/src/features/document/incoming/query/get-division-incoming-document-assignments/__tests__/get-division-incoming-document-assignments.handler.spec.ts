import { ForbiddenException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { PaginatedResponse } from "../../../../../common/pagination/paginated-response";
import { toIncomingDocumentAssignmentResponse } from "../../../mapper/incoming-document-assignment-mapper";
import { IncomingDocumentAssignmentsReadRepository } from "../../../repository/incoming-document-assignment-repository/incoming-document-assignment.read.repository";
import { GetDivisionIncomingDocumentAssignmentsHandler } from "../get-division-incoming-document-assignments.handler";
import { GetDivisionIncomingDocumentAssignmentsQuery } from "../get-division-incoming-document-assignments.query";

jest.mock("../../../mapper/incoming-document-assignment-mapper", () => ({
  toIncomingDocumentAssignmentResponse: jest.fn((a) => ({
    id: a.id,
    notice_of_action: a.notice_of_action,
  })),
}));

describe("GetDivisionIncomingDocumentAssignmentsHandler", () => {
  let handler: GetDivisionIncomingDocumentAssignmentsHandler;
  let assignmentReadRepository: { findAllByRoutedDivision: jest.Mock };

  beforeEach(async () => {
    assignmentReadRepository = {
      findAllByRoutedDivision: jest.fn().mockResolvedValue({
        data: [],
        nextCursor: null,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetDivisionIncomingDocumentAssignmentsHandler,
        { provide: IncomingDocumentAssignmentsReadRepository, useValue: assignmentReadRepository },
      ],
    }).compile();

    handler = module.get<GetDivisionIncomingDocumentAssignmentsHandler>(GetDivisionIncomingDocumentAssignmentsHandler);
  });

  const createQuery = (overrides: Partial<{
    incomingDocumentId: string;
    divisionId: string | null;
    filters: {
      limit: number;
      search: string;
      status: string;
      cursor: string;
      sort: string;
    };
  }> = {}) => {
    const divisionId = Object.prototype.hasOwnProperty.call(overrides, 'divisionId')
      ? overrides.divisionId
      : "division-123";

    return new GetDivisionIncomingDocumentAssignmentsQuery(
      overrides.incomingDocumentId ?? "doc-123",
      divisionId,
      overrides.filters ?? {
        limit: 20,
        search: undefined,
        status: undefined,
        cursor: undefined,
        sort: undefined,
      },
    );
  };

  describe("execute", () => {
    it("should throw ForbiddenException when divisionId is not provided", async () => {
      const query = createQuery({ divisionId: undefined });
      await expect(handler.execute(query)).rejects.toThrow(ForbiddenException);
      await expect(handler.execute(query)).rejects.toThrow("Division users can only access assignments associated with their division.");
    });

    it("should return paginated response with mapped assignments", async () => {
      const mockAssignments = [
        { id: "assignment-1", notice_of_action: "Review" },
        { id: "assignment-2", notice_of_action: "Approve" },
      ];
      assignmentReadRepository.findAllByRoutedDivision.mockResolvedValue({
        data: mockAssignments,
        nextCursor: "cursor-123",
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(assignmentReadRepository.findAllByRoutedDivision).toHaveBeenCalledWith(
        "doc-123",
        "division-123",
        query.filters,
      );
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
      assignmentReadRepository.findAllByRoutedDivision.mockResolvedValue({
        data: [],
        nextCursor: null,
      });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result).toEqual({ data: [], nextCursor: null });
    });
  });
});