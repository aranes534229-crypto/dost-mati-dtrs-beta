import { ConflictException, NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource, EntityManager } from "typeorm";
import { DivisionEntity } from "../../../../../user/entities/division.entity";
import { DivisionService } from "../../../../../user/service/division.service";
import { IncomingDocumentAssignmentEntity, OfficeType } from "../../../entities/incoming-document-assignment.entity";
import { AssignmentStatus } from "../../../enums/assignment-status.enum";
import { IncomingDocumentAssignmentsWriteRepository } from "../../../repository/incoming-document-assignment-repository/incoming-document-assignment.write.repository";
import { IncomingDocumentsWriteRepository } from "../../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { IncomingDocumentRoutingRepository } from "../../../repository/incoming-document-routing-repository";
import { AssignmentCounterService } from "../../../services/assignment-counter.service";
import { IncomingDocumentActivityService } from "../../../services/incoming-document-activity.service";
import { DeleteIncomingDocumentAssignmentCommand } from "../delete-incoming-document-assignment.command";
import { DeleteIncomingDocumentAssignmentHandler } from "../delete-incoming-document-assignment.handler";

describe("DeleteIncomingDocumentAssignmentHandler", () => {
  let handler: DeleteIncomingDocumentAssignmentHandler;
  let dataSource: { transaction: jest.Mock };
  let assignmentWriteRepository: { findForUpdate: jest.Mock; delete: jest.Mock };
  let routingRepository: { findByIncomingDocumentAndDivision: jest.Mock };
  let incomingWriteRepository: { update: jest.Mock };
  let counterService: { adjustIncomingRoutingtCounts: jest.Mock; adjustIncomingGlobalCounts: jest.Mock; unassignChanges: jest.Mock };
  let activityService: { assignmentDeleted: jest.Mock };
  let divisionService: { findById: jest.Mock };

  const createCommand = (overrides: Partial<{
    incomingDocumentId: string;
    assignmentId: string;
    actorId: string;
  }> = {}) => {
    return new DeleteIncomingDocumentAssignmentCommand(
      overrides.assignmentId ?? "assignment-123",
      overrides.incomingDocumentId ?? "doc-123",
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

  beforeEach(async () => {
    dataSource = {
      transaction: jest.fn().mockImplementation(async (cb: (manager: any) => Promise<unknown>) =>
        cb({}),
      ),
    };

    assignmentWriteRepository = {
      findForUpdate: jest.fn(),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    routingRepository = { findByIncomingDocumentAndDivision: jest.fn() };
    incomingWriteRepository = { update: jest.fn().mockResolvedValue(true) };
    counterService = {
      adjustIncomingRoutingtCounts: jest.fn().mockResolvedValue(undefined),
      adjustIncomingGlobalCounts: jest.fn().mockResolvedValue(undefined),
      unassignChanges: jest.fn().mockImplementation((status: AssignmentStatus) => {
        const changes: Record<string, number> = { total: -1 };
        if (status === AssignmentStatus.ONGOING) changes.ongoing = -1;
        return changes;
      }),
    };
    activityService = { assignmentDeleted: jest.fn().mockResolvedValue(undefined) };
    divisionService = { findById: jest.fn().mockResolvedValue({ id: "division-123", division_name: "Test Division" }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeleteIncomingDocumentAssignmentHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: IncomingDocumentAssignmentsWriteRepository, useValue: assignmentWriteRepository },
        { provide: IncomingDocumentRoutingRepository, useValue: routingRepository },
        { provide: IncomingDocumentsWriteRepository, useValue: incomingWriteRepository },
        { provide: AssignmentCounterService, useValue: counterService },
        { provide: IncomingDocumentActivityService, useValue: activityService },
        { provide: DivisionService, useValue: divisionService },
      ],
    }).compile();

    handler = module.get<DeleteIncomingDocumentAssignmentHandler>(DeleteIncomingDocumentAssignmentHandler);
  });

  describe("execute", () => {
    it("should successfully delete PENDING DIVISION assignment", async () => {
      const mockAssignment = createMockAssignment({ status: AssignmentStatus.PENDING });
      assignmentWriteRepository.findForUpdate.mockResolvedValueOnce(mockAssignment);
      routingRepository.findByIncomingDocumentAndDivision.mockResolvedValueOnce({ id: "routing-123" });

      const command = createCommand();
      await handler.execute(command);

      expect(assignmentWriteRepository.findForUpdate).toHaveBeenCalledWith("assignment-123", expect.any(Object));
      expect(assignmentWriteRepository.delete).toHaveBeenCalledWith("assignment-123", expect.any(Object));
      expect(counterService.adjustIncomingRoutingtCounts).toHaveBeenCalledWith(
        "routing-123",
        expect.objectContaining({ total: -1 }),
        expect.any(Object),
      );
      expect(counterService.adjustIncomingGlobalCounts).toHaveBeenCalledWith(
        "doc-123",
        expect.objectContaining({ total: -1 }),
        expect.any(Object),
      );
      expect(activityService.assignmentDeleted).toHaveBeenCalled();
    });

    it("should successfully delete ONGOING DIVISION assignment", async () => {
      const mockAssignment = createMockAssignment({ status: AssignmentStatus.ONGOING });
      assignmentWriteRepository.findForUpdate.mockResolvedValueOnce(mockAssignment);
      routingRepository.findByIncomingDocumentAndDivision.mockResolvedValueOnce({ id: "routing-123" });

      const command = createCommand();
      await handler.execute(command);

      expect(counterService.adjustIncomingRoutingtCounts).toHaveBeenCalledWith(
        "routing-123",
        expect.objectContaining({ total: -1, ongoing: -1 }),
        expect.any(Object),
      );
      expect(counterService.adjustIncomingGlobalCounts).toHaveBeenCalledWith(
        "doc-123",
        expect.objectContaining({ total: -1, ongoing: -1 }),
        expect.any(Object),
      );
    });

    it("should successfully delete MAIN office assignment", async () => {
      const mockAssignment = createMockAssignment({ office_type: OfficeType.MAIN, division_id: null, status: AssignmentStatus.ONGOING });
      assignmentWriteRepository.findForUpdate.mockResolvedValueOnce(mockAssignment);
      // No routing for MAIN

      const command = createCommand();
      await handler.execute(command);

      expect(routingRepository.findByIncomingDocumentAndDivision).not.toHaveBeenCalled();
      expect(counterService.adjustIncomingRoutingtCounts).not.toHaveBeenCalled();
      expect(counterService.adjustIncomingGlobalCounts).toHaveBeenCalledWith(
        "doc-123",
        expect.objectContaining({ total: -1, ongoing: -1 }),
        expect.any(Object),
      );
    });

    it("should throw NotFoundException when assignment not found", async () => {
      assignmentWriteRepository.findForUpdate.mockResolvedValueOnce(null);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(command)).rejects.toThrow("Assignment does not exist.");
    });

    it("should throw NotFoundException when assignment belongs to different document", async () => {
      const mockAssignment = createMockAssignment({ incoming_document_id: "other-doc" });
      assignmentWriteRepository.findForUpdate.mockResolvedValueOnce(mockAssignment);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(command)).rejects.toThrow("Assignment does not exist.");
    });

    it("should throw ConflictException when assignment is COMPLETE", async () => {
      const mockAssignment = createMockAssignment({
        status: AssignmentStatus.COMPLETE,
        incoming_document_id: "doc-123",
      });
      // Use mockResolvedValue to allow multiple calls (each expect calls execute)
      assignmentWriteRepository.findForUpdate.mockResolvedValue(mockAssignment);
      routingRepository.findByIncomingDocumentAndDivision.mockResolvedValue({ id: "routing-123" });

      const command = createCommand();

      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toThrow("Completed assignments cannot be deleted.");
    });

    it("should update incoming document updated_at timestamp", async () => {
      const mockAssignment = createMockAssignment({ status: AssignmentStatus.PENDING });
      assignmentWriteRepository.findForUpdate.mockResolvedValueOnce(mockAssignment);
      routingRepository.findByIncomingDocumentAndDivision.mockResolvedValueOnce({ id: "routing-123" });

      const command = createCommand();
      await handler.execute(command);

      expect(incomingWriteRepository.update).toHaveBeenCalledWith(
        "doc-123",
        expect.objectContaining({ updated_at: expect.any(Date) }),
        expect.any(Object),
      );
    });

    it("should log activity with correct metadata for DIVISION assignment", async () => {
      const mockAssignment = createMockAssignment({ office_type: OfficeType.DIVISION, status: AssignmentStatus.PENDING });
      assignmentWriteRepository.findForUpdate.mockResolvedValueOnce(mockAssignment);
      routingRepository.findByIncomingDocumentAndDivision.mockResolvedValueOnce({ id: "routing-123" });

      const command = createCommand({ actorId: "user-456" });
      await handler.execute(command);

      expect(activityService.assignmentDeleted).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          incomingDocumentId: "doc-123",
          actorId: "user-456",
          assignmentId: "assignment-123",
          officeType: OfficeType.DIVISION,
          noticeOfAction: mockAssignment.notice_of_action,
          divisionId: "division-123",
          divisionName: "Test Division",
        }),
      );
    });

    it("should log activity without division info for MAIN assignment", async () => {
      const mockAssignment = createMockAssignment({ office_type: OfficeType.MAIN, division_id: null, status: AssignmentStatus.ONGOING });
      assignmentWriteRepository.findForUpdate.mockResolvedValueOnce(mockAssignment);

      const command = createCommand({ actorId: "user-456" });
      await handler.execute(command);

      expect(activityService.assignmentDeleted).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          incomingDocumentId: "doc-123",
          actorId: "user-456",
          assignmentId: "assignment-123",
          officeType: OfficeType.MAIN,
          noticeOfAction: mockAssignment.notice_of_action,
        }),
      );
      expect(activityService.assignmentDeleted).toHaveBeenCalledWith(
        expect.any(Object),
        expect.not.objectContaining({
          divisionId: expect.any(String),
          divisionName: expect.any(String),
        }),
      );
    });
  });
});