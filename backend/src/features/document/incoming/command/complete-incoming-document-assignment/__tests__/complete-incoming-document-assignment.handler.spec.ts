import { ConflictException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource, EntityManager } from "typeorm";
import { DocumentFileService } from "../../../../document-file/service/document-file.service";
import { Role } from "../../../../../../auth/authorization/enum/roles.enum";
import { AdminNotificationService } from "../../../../../notification/services/admin-notification.service";
import { DivisionNotificationService } from "../../../../../notification/services/division-notification.service";
import { DivisionEntity } from "../../../../../user/entities/division.entity";
import { DivisionService } from "../../../../../user/service/division.service";
import { IncomingDocumentAssignmentEntity, OfficeType } from "../../../entities/incoming-document-assignment.entity";
import { AssignmentStatus } from "../../../enums/assignment-status.enum";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentAssignmentsWriteRepository } from "../../../repository/incoming-document-assignment-repository/incoming-document-assignment.write.repository";
import { IncomingDocumentRoutingRepository } from "../../../repository/incoming-document-routing-repository";
import { AssignmentCounterService } from "../../../services/assignment-counter.service";
import { IncomingDocumentActivityService } from "../../../services/incoming-document-activity.service";
import { CompleteIncomingDocumentAssignmentCommand } from "../complete-incoming-document-assignment.command";
import { CompleteIncomingDocumentAssignmentHandler } from "../complete-incoming-document-assignment.handler";

describe("CompleteIncomingDocumentAssignmentHandler", () => {
  let handler: CompleteIncomingDocumentAssignmentHandler;
  let dataSource: { transaction: jest.Mock };
  let assignmentWriteRepository: { findForUpdate: jest.Mock; complete: jest.Mock };
  let routingRepository: { findByIncomingDocumentAndDivision: jest.Mock };
  let counterService: { adjustIncomingRoutingtCounts: jest.Mock; adjustIncomingGlobalCounts: jest.Mock };
  let activityService: { assignmentActionTaken: jest.Mock };
  let divisionService: { findById: jest.Mock };
  let incomingRepository: { findById: jest.Mock };
  let documentFileService: { findById: jest.Mock };
  let adminNotificationService: {
    notifyDivisionAssignmentActionSubmitted: jest.Mock;
    notifyMainOfficeAssignmentActionSubmitted: jest.Mock;
  };
  let divisionNotificationService: { notifyMainOfficeAssignmentActionSubmitted: jest.Mock };

  beforeEach(async () => {
    dataSource = {
      transaction: jest.fn().mockImplementation(async (cb: (manager: EntityManager) => Promise<unknown>) =>
        cb({} as EntityManager),
      ),
    };

    assignmentWriteRepository = {
      findForUpdate: jest.fn(),
      complete: jest.fn().mockResolvedValue(true),
    };
    routingRepository = { findByIncomingDocumentAndDivision: jest.fn() };
    counterService = {
      adjustIncomingRoutingtCounts: jest.fn().mockResolvedValue(undefined),
      adjustIncomingGlobalCounts: jest.fn().mockResolvedValue(undefined),
    };
    activityService = { assignmentActionTaken: jest.fn().mockResolvedValue(undefined) };
    divisionService = { findById: jest.fn().mockResolvedValue({ id: "division-123", division_name: "Test Division" }) };
    incomingRepository = { findById: jest.fn().mockResolvedValue({ id: "doc-123", document_file_id: "file-123", subject: "Test Subject" }) };
    documentFileService = { findById: jest.fn().mockResolvedValue({ code: "INC-2024-0001" }) };
    adminNotificationService = {
      notifyDivisionAssignmentActionSubmitted: jest.fn().mockResolvedValue(undefined),
      notifyMainOfficeAssignmentActionSubmitted: jest.fn().mockResolvedValue(undefined),
    };
    divisionNotificationService = {
      notifyMainOfficeAssignmentActionSubmitted: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CompleteIncomingDocumentAssignmentHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: IncomingDocumentAssignmentsWriteRepository, useValue: assignmentWriteRepository },
        { provide: IncomingDocumentRoutingRepository, useValue: routingRepository },
        { provide: AssignmentCounterService, useValue: counterService },
        { provide: IncomingDocumentActivityService, useValue: activityService },
        { provide: DivisionService, useValue: divisionService },
        { provide: IncomingDocumentsReadRepository, useValue: incomingRepository },
        { provide: DocumentFileService, useValue: documentFileService },
        { provide: AdminNotificationService, useValue: adminNotificationService },
        { provide: DivisionNotificationService, useValue: divisionNotificationService },
      ],
    }).compile();

    handler = module.get<CompleteIncomingDocumentAssignmentHandler>(CompleteIncomingDocumentAssignmentHandler);
  });

  const createCommand = (overrides: Partial<{
    assignmentId: string;
    userId: string;
    userRole: Role;
    actionTaken: string;
  }> = {}) => {
    return new CompleteIncomingDocumentAssignmentCommand(
      overrides.assignmentId ?? "assignment-123",
      overrides.userId ?? "user-123",
      overrides.userRole ?? Role.Division,
      { actionTaken: overrides.actionTaken ?? "Completed the task" },
    );
  };

  const createMockAssignment = (overrides: Partial<{
    id: string;
    incoming_document_id: string;
    office_type: OfficeType;
    division_id: string | null;
    status: AssignmentStatus;
  }> = {}) => ({
    id: overrides.id ?? "assignment-123",
    incoming_document_id: overrides.incoming_document_id ?? "doc-123",
    office_type: overrides.office_type ?? OfficeType.DIVISION,
    division_id: overrides.division_id ?? "division-123",
    status: overrides.status ?? AssignmentStatus.ONGOING,
  });

  describe("execute", () => {
    describe("MAIN office assignment", () => {
      it("should complete MAIN assignment when user is Admin", async () => {
        const mockAssignment = createMockAssignment({ office_type: OfficeType.MAIN, status: AssignmentStatus.ONGOING });
        assignmentWriteRepository.findForUpdate.mockResolvedValue(mockAssignment);

        const command = createCommand({ userRole: Role.Admin });
        await handler.execute(command);

        expect(assignmentWriteRepository.complete).toHaveBeenCalledWith(
          "assignment-123",
          "Completed the task",
          "user-123",
          expect.any(Object),
        );
        expect(counterService.adjustIncomingGlobalCounts).toHaveBeenCalled();
        expect(activityService.assignmentActionTaken).toHaveBeenCalled();
      });

      it("should complete MAIN assignment when user is SuperAdmin", async () => {
        const mockAssignment = createMockAssignment({ office_type: OfficeType.MAIN, status: AssignmentStatus.ONGOING });
        assignmentWriteRepository.findForUpdate.mockResolvedValue(mockAssignment);

        const command = createCommand({ userRole: Role.SuperAdmin });
        await handler.execute(command);

        expect(assignmentWriteRepository.complete).toHaveBeenCalled();
      });

      it("should throw ForbiddenException when non-Admin tries to complete MAIN assignment", async () => {
        const mockAssignment = createMockAssignment({ office_type: OfficeType.MAIN, status: AssignmentStatus.ONGOING });
        assignmentWriteRepository.findForUpdate.mockResolvedValue(mockAssignment);

        const command = createCommand({ userRole: Role.Division });
        await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
        await expect(handler.execute(command)).rejects.toThrow("You are not allowed to complete main office assignments.");
      });
    });

    describe("DIVISION assignment", () => {
      it("should complete DIVISION assignment when user is Division role", async () => {
        const mockAssignment = createMockAssignment({ office_type: OfficeType.DIVISION, status: AssignmentStatus.ONGOING });
        assignmentWriteRepository.findForUpdate.mockResolvedValue(mockAssignment);
        routingRepository.findByIncomingDocumentAndDivision.mockResolvedValue({ id: "routing-123" });

        const command = createCommand({ userRole: Role.Division });
        await handler.execute(command);

        expect(assignmentWriteRepository.complete).toHaveBeenCalled();
        expect(counterService.adjustIncomingRoutingtCounts).toHaveBeenCalled();
        expect(counterService.adjustIncomingGlobalCounts).toHaveBeenCalled();
        expect(activityService.assignmentActionTaken).toHaveBeenCalled();
      });

      it("should complete DIVISION assignment from PENDING status", async () => {
        const mockAssignment = createMockAssignment({ office_type: OfficeType.DIVISION, status: AssignmentStatus.PENDING });
        assignmentWriteRepository.findForUpdate.mockResolvedValue(mockAssignment);
        routingRepository.findByIncomingDocumentAndDivision.mockResolvedValue({ id: "routing-123" });

        const command = createCommand({ userRole: Role.Division });
        await handler.execute(command);

        expect(assignmentWriteRepository.complete).toHaveBeenCalled();
      });

      it("should throw ForbiddenException when non-Division user tries to complete DIVISION assignment", async () => {
        const mockAssignment = createMockAssignment({ office_type: OfficeType.DIVISION, status: AssignmentStatus.ONGOING });
        assignmentWriteRepository.findForUpdate.mockResolvedValue(mockAssignment);

        const command = createCommand({ userRole: Role.Admin });
        await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
        await expect(handler.execute(command)).rejects.toThrow("You are not allowed to complete division assignments.");
      });

      it("should throw ConflictException when assignment status is not PENDING or ONGOING", async () => {
        const mockAssignment = createMockAssignment({ office_type: OfficeType.DIVISION, status: AssignmentStatus.COMPLETE });
        assignmentWriteRepository.findForUpdate.mockResolvedValue(mockAssignment);

        const command = createCommand({ userRole: Role.Division });
        await expect(handler.execute(command)).rejects.toThrow(ConflictException);
        await expect(handler.execute(command)).rejects.toThrow("Incoming document assignment cannot be completed.");
      });

      it("should throw ConflictException when complete fails", async () => {
        const mockAssignment = createMockAssignment({ office_type: OfficeType.DIVISION, status: AssignmentStatus.ONGOING });
        assignmentWriteRepository.findForUpdate.mockResolvedValue(mockAssignment);
        assignmentWriteRepository.complete.mockResolvedValue(false);
        routingRepository.findByIncomingDocumentAndDivision.mockResolvedValue({ id: "routing-123" });

        const command = createCommand({ userRole: Role.Division });
        await expect(handler.execute(command)).rejects.toThrow(ConflictException);
        await expect(handler.execute(command)).rejects.toThrow("Incoming document assignment could not be completed.");
      });
    });

    describe("common validations", () => {
      it("should throw NotFoundException when assignment not found", async () => {
        assignmentWriteRepository.findForUpdate.mockResolvedValue(null);

        const command = createCommand();
        await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
        await expect(handler.execute(command)).rejects.toThrow("Incoming document assignment not found.");
      });

      it("should trim actionTaken before saving", async () => {
        const mockAssignment = createMockAssignment({ office_type: OfficeType.DIVISION, status: AssignmentStatus.ONGOING });
        assignmentWriteRepository.findForUpdate.mockResolvedValue(mockAssignment);
        routingRepository.findByIncomingDocumentAndDivision.mockResolvedValue({ id: "routing-123" });

        const command = createCommand({ actionTaken: "  Completed task  " });
        await handler.execute(command);

        expect(assignmentWriteRepository.complete).toHaveBeenCalledWith(
          "assignment-123",
          "Completed task",
          "user-123",
          expect.any(Object),
        );
      });

      it("should log activity with correct metadata for DIVISION assignment", async () => {
        const mockAssignment = createMockAssignment({ office_type: OfficeType.DIVISION, status: AssignmentStatus.ONGOING });
        assignmentWriteRepository.findForUpdate.mockResolvedValue(mockAssignment);
        routingRepository.findByIncomingDocumentAndDivision.mockResolvedValue({ id: "routing-123" });

        const command = createCommand({ userRole: Role.Division });
        await handler.execute(command);

        expect(activityService.assignmentActionTaken).toHaveBeenCalledWith(
          expect.any(Object),
          expect.objectContaining({
            incomingDocumentId: "doc-123",
            actorId: "user-123",
            assignmentId: "assignment-123",
            officeType: OfficeType.DIVISION,
            actionTaken: "Completed the task",
            divisionId: "division-123",
            divisionName: "Test Division",
          }),
        );
      });

      it("should log activity without division info for MAIN assignment", async () => {
        const mockAssignment = createMockAssignment({ office_type: OfficeType.MAIN, status: AssignmentStatus.ONGOING });
        assignmentWriteRepository.findForUpdate.mockResolvedValue(mockAssignment);

        const command = createCommand({ userRole: Role.Admin });
        await handler.execute(command);

        expect(activityService.assignmentActionTaken).toHaveBeenCalledWith(
          expect.any(Object),
          expect.objectContaining({
            incomingDocumentId: "doc-123",
            actorId: "user-123",
            assignmentId: "assignment-123",
            officeType: OfficeType.MAIN,
            actionTaken: "Completed the task",
          }),
        );
        expect(activityService.assignmentActionTaken).toHaveBeenCalledWith(
          expect.any(Object),
          expect.not.objectContaining({
            divisionId: expect.any(String),
            divisionName: expect.any(String),
          }),
        );
      });

      it("should apply correct counter changes for ONGOING -> COMPLETE transition", async () => {
        const mockAssignment = createMockAssignment({ office_type: OfficeType.DIVISION, status: AssignmentStatus.ONGOING });
        assignmentWriteRepository.findForUpdate.mockResolvedValue(mockAssignment);
        routingRepository.findByIncomingDocumentAndDivision.mockResolvedValue({ id: "routing-123" });

        const command = createCommand({ userRole: Role.Division });
        await handler.execute(command);

        // Verify counter changes: ongoing -1, complete +1
        expect(counterService.adjustIncomingRoutingtCounts).toHaveBeenCalledWith(
          "routing-123",
          expect.objectContaining({ ongoing: -1, complete: 1 }),
          expect.any(Object),
        );
        expect(counterService.adjustIncomingGlobalCounts).toHaveBeenCalledWith(
          "doc-123",
          expect.objectContaining({ ongoing: -1, complete: 1 }),
          expect.any(Object),
        );
      });
    });
  });
});