import { NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { RoutedDivisionAssigmentsResponse } from "../../dto/routed-division-assigments-response.dto";
import { IncomingDocumentAssignmentsReadRepository } from "../../../repository/incoming-document-assignment-repository/incoming-document-assignment.read.repository";
import { IncomingDocumentRoutingRepository } from "../../../repository/incoming-document-routing-repository";
import { GetIncomingDocumentAssignmentsByRoutingIdHandler } from "../get-incoming-document-assignments-by-routing-id.handler";
import { GetIncomingDocumentAssignmentsByRoutingIdQuery } from "../get-incoming-document-assignments-by-routing-id.query";

describe("GetIncomingDocumentAssignmentsByRoutingIdHandler", () => {
  let handler: GetIncomingDocumentAssignmentsByRoutingIdHandler;
  let routingRepository: { findById: jest.Mock };
  let assignmentReadRepository: { findAllByRoutingId: jest.Mock };

  beforeEach(async () => {
    routingRepository = { findById: jest.fn().mockResolvedValue(null) };
    assignmentReadRepository = { findAllByRoutingId: jest.fn().mockResolvedValue([]) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetIncomingDocumentAssignmentsByRoutingIdHandler,
        { provide: IncomingDocumentRoutingRepository, useValue: routingRepository },
        { provide: IncomingDocumentAssignmentsReadRepository, useValue: assignmentReadRepository },
      ],
    }).compile();

    handler = module.get<GetIncomingDocumentAssignmentsByRoutingIdHandler>(GetIncomingDocumentAssignmentsByRoutingIdHandler);
  });

  const createQuery = (overrides: Partial<{
    routingId: string;
  }> = {}) => {
    return new GetIncomingDocumentAssignmentsByRoutingIdQuery(
      overrides.routingId ?? "routing-123",
    );
  };

  const createMockAssignment = (overrides: Partial<{
    id: string;
    notice_of_action: string;
    notice_description: string | null;
    created_at: Date;
    created_by: { full_name: string; position: string } | null;
    action_taken: string | null;
    action_taken_at: Date | null;
    action_taken_by: { full_name: string; position: string } | null;
    status: string;
  }> = {}) => ({
    id: overrides.id ?? "assignment-1",
    notice_of_action: overrides.notice_of_action ?? "Review",
    notice_description: overrides.notice_description ?? "Please review",
    created_at: overrides.created_at ?? new Date("2024-01-15"),
    created_by: overrides.created_by ?? { full_name: "Creator User", position: "Staff" },
    action_taken: overrides.action_taken ?? "Completed",
    action_taken_at: overrides.action_taken_at ?? new Date("2024-01-16"),
    action_taken_by: overrides.action_taken_by ?? { full_name: "Action User", position: "Officer" },
    status: overrides.status ?? "COMPLETE",
  });

  describe("execute", () => {
    it("should throw NotFoundException when routing not found", async () => {
      routingRepository.findById.mockResolvedValue(null);

      const query = createQuery();
      await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(query)).rejects.toThrow("Routing does not exist");
    });

    it("should return mapped assignments when routing exists", async () => {
      routingRepository.findById.mockResolvedValue({ id: "routing-123" });
      const mockAssignments = [createMockAssignment(), createMockAssignment({ id: "assignment-2" })];
      assignmentReadRepository.findAllByRoutingId.mockResolvedValue(mockAssignments);

      const query = createQuery();
      const result = await handler.execute(query);

      expect(routingRepository.findById).toHaveBeenCalledWith("routing-123");
      expect(assignmentReadRepository.findAllByRoutingId).toHaveBeenCalledWith("routing-123");
      expect(result).toEqual([
        {
          id: "assignment-1",
          notice_of_action: "Review",
          notice_description: "Please review",
          created_at: mockAssignments[0].created_at,
          created_by: { full_name: "Creator User", position: "Staff" },
          action_taken: "Completed",
          action_taken_at: mockAssignments[0].action_taken_at,
          action_taken_by: { full_name: "Action User", position: "Officer" },
          status: "COMPLETE",
        },
        {
          id: "assignment-2",
          notice_of_action: "Review",
          notice_description: "Please review",
          created_at: mockAssignments[1].created_at,
          created_by: { full_name: "Creator User", position: "Staff" },
          action_taken: "Completed",
          action_taken_at: mockAssignments[1].action_taken_at,
          action_taken_by: { full_name: "Action User", position: "Officer" },
          status: "COMPLETE",
        },
      ]);
    });

    it("should handle null created_by and action_taken_by", async () => {
      routingRepository.findById.mockResolvedValue({ id: "routing-123" });
      const mockAssignments = [
        {
          id: "assignment-1",
          notice_of_action: "Review",
          notice_description: "Please review",
          created_at: new Date("2024-01-15"),
          created_by: null,
          action_taken: null,
          action_taken_at: null,
          action_taken_by: null,
          status: "COMPLETE",
        },
      ];
      assignmentReadRepository.findAllByRoutingId.mockResolvedValue(mockAssignments);

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result[0].created_by).toBeNull();
      expect(result[0].action_taken_by).toBeNull();
      expect(result[0].action_taken).toBeNull();
      expect(result[0].action_taken_at).toBeNull();
    });

    it("should handle empty assignments", async () => {
      routingRepository.findById.mockResolvedValue({ id: "routing-123" });
      assignmentReadRepository.findAllByRoutingId.mockResolvedValue([]);

      const query = createQuery();
      const result = await handler.execute(query);

      expect(result).toEqual([]);
    });
  });
});