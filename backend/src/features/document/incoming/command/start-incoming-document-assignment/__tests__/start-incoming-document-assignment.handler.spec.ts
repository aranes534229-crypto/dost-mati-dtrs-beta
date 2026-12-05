import { ConflictException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource, EntityManager } from "typeorm";
import { DivisionService } from "../../../../../user/service/division.service";
import { IncomingDocumentAssignmentEntity, OfficeType } from "../../../entities/incoming-document-assignment.entity";
import { AssignmentStatus } from "../../../enums/assignment-status.enum";
import { IncomingDocumentAssignmentsReadRepository } from "../../../repository/incoming-document-assignment-repository/incoming-document-assignment.read.repository";
import { IncomingDocumentAssignmentsWriteRepository } from "../../../repository/incoming-document-assignment-repository/incoming-document-assignment.write.repository";
import { IncomingDocumentRoutingRepository } from "../../../repository/incoming-document-routing-repository";
import { AssignmentCounterService } from "../../../services/assignment-counter.service";
import { IncomingDocumentActivityService } from "../../../services/incoming-document-activity.service";
import { StartIncomingDocumentAssignmentCommand } from "../start-incoming-document-assignment.command";
import { StartIncomingDocumentAssignmentHandler } from "../start-incoming-document-assignment.handler";

describe("StartIncomingDocumentAssignmentHandler", () => {
  let handler: StartIncomingDocumentAssignmentHandler;
  let dataSource: { transaction: jest.Mock };
  let readRepository: { findById: jest.Mock; existsOngoingDivisionAssignment: jest.Mock };
  let writeRepository: { updatePendingToOngoing: jest.Mock };
  let routingRepository: { findByIncomingDocumentAndDivision: jest.Mock };
  let counterService: { adjustIncomingRoutingtCounts: jest.Mock; adjustIncomingGlobalCounts: jest.Mock; statusTransitionChanges: jest.Mock };
  let activityService: { assignmentAcknowledged: jest.Mock };
  let divisionService: { findById: jest.Mock };

  beforeEach(async () => {
    dataSource = {
      transaction: jest.fn().mockImplementation(async (cb: (manager: EntityManager) => Promise<unknown>) =>
        cb({} as EntityManager),
      ),
    };

    readRepository = {
      findById: jest.fn(),
      existsOngoingDivisionAssignment: jest.fn().mockResolvedValue(false),
    };
    writeRepository = { updatePendingToOngoing: jest.fn().mockResolvedValue(true) };
    routingRepository = { findByIncomingDocumentAndDivision: jest.fn().mockResolvedValue({ id: "routing-123" }) };
    counterService = {
      adjustIncomingRoutingtCounts: jest.fn().mockResolvedValue(undefined),
      adjustIncomingGlobalCounts: jest.fn().mockResolvedValue(undefined),
      statusTransitionChanges: jest.fn().mockImplementation((from: AssignmentStatus, to: AssignmentStatus) => {
        const changes: Record<string, number> = {};
        if (from === AssignmentStatus.PENDING && to === AssignmentStatus.ONGOING) {
          changes.ongoing = 1;
        }
        return changes;
      }),
    };
    activityService = { assignmentAcknowledged: jest.fn().mockResolvedValue(undefined) };
    divisionService = { findById: jest.fn().mockResolvedValue({ id: "division-123", division_name: "Test Division" }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StartIncomingDocumentAssignmentHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: IncomingDocumentAssignmentsReadRepository, useValue: readRepository },
        { provide: IncomingDocumentAssignmentsWriteRepository, useValue: writeRepository },
        { provide: IncomingDocumentRoutingRepository, useValue: routingRepository },
        { provide: AssignmentCounterService, useValue: counterService },
        { provide: IncomingDocumentActivityService, useValue: activityService },
        { provide: DivisionService, useValue: divisionService },
      ],
    }).compile();

    handler = module.get<StartIncomingDocumentAssignmentHandler>(StartIncomingDocumentAssignmentHandler);
  });

  const createCommand = (overrides: Partial<{
    assignmentId: string;
    divisionId?: string | undefined;
    actorId: string;
  }> = {}) => {
    const divisionId = Object.prototype.hasOwnProperty.call(overrides, 'divisionId')
      ? overrides.divisionId
      : "division-123";

    return new StartIncomingDocumentAssignmentCommand(
      overrides.assignmentId ?? "assignment-123",
      divisionId,
      overrides.actorId ?? "user-123",
    );
  };

  const createMockAssignment = (overrides: Partial<{
    id: string;
    incoming_document_id: string;
    office_type: OfficeType;
    division_id: string | null;
    status: AssignmentStatus;
    notice_of_action: string;
  }> = {}) => ({
    id: overrides.id ?? "assignment-123",
    incoming_document_id: overrides.incoming_document_id ?? "doc-123",
    office_type: overrides.office_type ?? OfficeType.DIVISION,
    division_id: overrides.division_id ?? "division-123",
    status: overrides.status ?? AssignmentStatus.PENDING,
    notice_of_action: overrides.notice_of_action ?? "Review",
  });

  describe("execute", () => {
    it("should throw ForbiddenException when divisionId is not provided", async () => {
      const command = createCommand({ divisionId: undefined });
      await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
      await expect(handler.execute(command)).rejects.toThrow("Only division users can perform this action.");
    });

    it("should successfully start PENDING DIVISION assignment", async () => {
      const mockAssignment = createMockAssignment({ status: AssignmentStatus.PENDING });
      readRepository.findById.mockResolvedValue(mockAssignment);

      const command = createCommand();
      await handler.execute(command);

      expect(readRepository.findById).toHaveBeenCalledWith("assignment-123", expect.any(Object));
      expect(readRepository.existsOngoingDivisionAssignment).toHaveBeenCalledWith(
        "doc-123",
        "division-123",
        expect.any(Object),
      );
      expect(writeRepository.updatePendingToOngoing).toHaveBeenCalledWith("assignment-123", expect.any(Object));
      expect(counterService.adjustIncomingRoutingtCounts).toHaveBeenCalledWith(
        "routing-123",
        expect.objectContaining({ ongoing: 1 }),
        expect.any(Object),
      );
      expect(counterService.adjustIncomingGlobalCounts).toHaveBeenCalledWith(
        "doc-123",
        expect.objectContaining({ ongoing: 1 }),
        expect.any(Object),
      );
      expect(activityService.assignmentAcknowledged).toHaveBeenCalled();
    });

    it("should throw NotFoundException when assignment not found", async () => {
      readRepository.findById.mockResolvedValue(null);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(command)).rejects.toThrow("Assignment does not exist. Please refresh the page and try again.");
    });

    it("should throw ConflictException when assignment is not PENDING", async () => {
      const mockAssignment = createMockAssignment({ status: AssignmentStatus.ONGOING });
      readRepository.findById.mockResolvedValue(mockAssignment);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toThrow("Cannot start assignment. Its current status is ONGOING.");
    });

    it("should throw ConflictException when assignment is COMPLETE", async () => {
      const mockAssignment = createMockAssignment({ status: AssignmentStatus.COMPLETE });
      readRepository.findById.mockResolvedValue(mockAssignment);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
    });

    it("should throw ConflictException when division already has ONGOING assignment for same document", async () => {
      const mockAssignment = createMockAssignment({ status: AssignmentStatus.PENDING });
      readRepository.findById.mockResolvedValue(mockAssignment);
      readRepository.existsOngoingDivisionAssignment.mockResolvedValue(true);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toThrow(
        "This division already has an ongoing assignment for this document. Complete the existing assignment before starting another one.",
      );
    });

    it("should throw ConflictException when updatePendingToOngoing fails", async () => {
      const mockAssignment = createMockAssignment({ status: AssignmentStatus.PENDING });
      readRepository.findById.mockResolvedValue(mockAssignment);
      writeRepository.updatePendingToOngoing.mockResolvedValue(false);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Unable to start assignment. Its status may have changed. Please refresh the page and try again.",
      );
    });

    it("should log acknowledgement activity with correct metadata", async () => {
      const mockAssignment = createMockAssignment({ status: AssignmentStatus.PENDING, notice_of_action: "Review Document" });
      readRepository.findById.mockResolvedValue(mockAssignment);

      const command = createCommand({ actorId: "user-456" });
      await handler.execute(command);

      expect(activityService.assignmentAcknowledged).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          incomingDocumentId: "doc-123",
          assignmentId: "assignment-123",
          actorId: "user-456",
          officeType: OfficeType.DIVISION,
          divisionId: "division-123",
          divisionName: "Test Division",
          noticeOfAction: "Review Document",
        }),
      );
    });
  });
});