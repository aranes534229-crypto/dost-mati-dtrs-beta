import { BadRequestException, NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource, EntityManager } from "typeorm";
import { DocumentFileService } from "../../../../document-file/service/document-file.service";
import { AdminNotificationService } from "../../../../../notification/services/admin-notification.service";
import { DivisionNotificationService } from "../../../../../notification/services/division-notification.service";
import { DivisionEntity } from "../../../../../user/entities/division.entity";
import { DivisionService } from "../../../../../user/service/division.service";
import { IncomingDocumentAssignmentEntity, OfficeType } from "../../../entities/incoming-document-assignment.entity";
import { AssignmentStatus } from "../../../enums/assignment-status.enum";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { IncomingDocumentRoutingRepository } from "../../../repository/incoming-document-routing-repository";
import { AssignmentCounterService } from "../../../services/assignment-counter.service";
import { IncomingDocumentActivityService } from "../../../services/incoming-document-activity.service";
import { CreateIncomingDocumentAssignmentsCommand } from "../create-incoming-document-assigments.command";
import { CreateIncomingDocumentAssignmentsHandler } from "../create-incoming-document-assigments.handler";

describe("CreateIncomingDocumentAssignmentsHandler", () => {
  let handler: CreateIncomingDocumentAssignmentsHandler;
  let dataSource: { transaction: jest.Mock };
  let incomingReadRepository: { findById: jest.Mock };
  let incomingWriteRepository: { update: jest.Mock };
  let routingRepository: { findByIdForUpdate: jest.Mock };
  let counterService: { adjustIncomingRoutingtCounts: jest.Mock; adjustIncomingGlobalCounts: jest.Mock; createAssignmentChanges: jest.Mock };
  let incomingActivity: { assignmentCreated: jest.Mock };
  let divisionService: { findById: jest.Mock };
  let documentFileService: { findById: jest.Mock };
  let adminNotificationService: {
    notifyDivisionAssignmentCreated: jest.Mock;
    notifyMainOfficeAssignmentCreated: jest.Mock;
  };
  let divisionNotificationService: { notifyDivisionAssignmentCreated: jest.Mock };

  beforeEach(async () => {
    const mockManager = {
      save: jest.fn().mockImplementation((entity, data) => {
        if (Array.isArray(data)) {
          return data.map((d, i) => ({ ...d, id: `assignment-${i+1}` }));
        }
        return { ...data, id: "assignment-1" };
      }),
      getRepository: jest.fn().mockReturnValue({
        save: jest.fn().mockResolvedValue({}),
        create: jest.fn().mockReturnValue({}),
        update: jest.fn().mockResolvedValue({ affected: 1 }),
        delete: jest.fn().mockResolvedValue({ affected: 1 }),
        findOne: jest.fn().mockResolvedValue(null),
        find: jest.fn().mockResolvedValue([]),
        createQueryBuilder: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockReturnThis(),
          innerJoin: jest.fn().mockReturnThis(),
          leftJoin: jest.fn().mockReturnThis(),
          leftJoinAndSelect: jest.fn().mockReturnThis(),
          innerJoinAndSelect: jest.fn().mockReturnThis(),
          select: jest.fn().mockReturnThis(),
          addSelect: jest.fn().mockReturnThis(),
          orderBy: jest.fn().mockReturnThis(),
          addOrderBy: jest.fn().mockReturnThis(),
          take: jest.fn().mockReturnThis(),
          limit: jest.fn().mockReturnThis(),
          getMany: jest.fn().mockResolvedValue([]),
          getOne: jest.fn().mockResolvedValue(null),
          getRawOne: jest.fn().mockResolvedValue(null),
          getRawMany: jest.fn().mockResolvedValue([]),
          getExists: jest.fn().mockResolvedValue(false),
          setLock: jest.fn().mockReturnThis(),
        }),
      }),
    } as unknown as EntityManager;

    dataSource = {
      transaction: jest.fn().mockImplementation(async (cb: (manager: EntityManager) => Promise<unknown>) =>
        cb(mockManager),
      ),
    };

    incomingReadRepository = { findById: jest.fn().mockResolvedValue({ id: "doc-123", document_file_id: "file-123", subject: "Test Subject" }), findForUpdate: jest.fn().mockResolvedValue({ id: "doc-123", document_file_id: "file-123", subject: "Test Subject" }) };
    incomingWriteRepository = { update: jest.fn().mockResolvedValue(true) };
    routingRepository = { findByIdForUpdate: jest.fn() };
    counterService = {
      adjustIncomingRoutingtCounts: jest.fn().mockResolvedValue(undefined),
      adjustIncomingGlobalCounts: jest.fn().mockResolvedValue(undefined),
      createAssignmentChanges: jest.fn().mockImplementation((count, status) => {
        const changes: Record<string, number> = { total: count };
        if (status === AssignmentStatus.ONGOING) changes.ongoing = count;
        return changes;
      }),
    };
    incomingActivity = { assignmentCreated: jest.fn().mockResolvedValue(undefined) };
    divisionService = { findById: jest.fn().mockResolvedValue({ id: "division-123", division_name: "Test Division" }) };
    documentFileService = { findById: jest.fn().mockResolvedValue({ code: "INC-2024-0001" }) };
    adminNotificationService = {
      notifyDivisionAssignmentCreated: jest.fn().mockResolvedValue(undefined),
      notifyMainOfficeAssignmentCreated: jest.fn().mockResolvedValue(undefined),
    };
    divisionNotificationService = {
      notifyDivisionAssignmentCreated: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateIncomingDocumentAssignmentsHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: IncomingDocumentsReadRepository, useValue: incomingReadRepository },
        { provide: IncomingDocumentsWriteRepository, useValue: incomingWriteRepository },
        { provide: IncomingDocumentRoutingRepository, useValue: routingRepository },
        { provide: AssignmentCounterService, useValue: counterService },
        { provide: IncomingDocumentActivityService, useValue: incomingActivity },
        { provide: DivisionService, useValue: divisionService },
        { provide: DocumentFileService, useValue: documentFileService },
        { provide: AdminNotificationService, useValue: adminNotificationService },
        { provide: DivisionNotificationService, useValue: divisionNotificationService },
      ],
    }).compile();

    handler = module.get<CreateIncomingDocumentAssignmentsHandler>(CreateIncomingDocumentAssignmentsHandler);
  });

  const createCommand = (overrides: Partial<{
    incomingDocumentId: string;
    officeType: OfficeType;
    incomingDocumentRoutingId?: string | undefined;
    noticesOfActions: Array<{ noticeOfAction: string; noticeDescription?: string }>;
    createdById: string;
  }> = {}) => {
    const routingId = Object.prototype.hasOwnProperty.call(overrides, 'incomingDocumentRoutingId')
      ? overrides.incomingDocumentRoutingId
      : "routing-123";

    return new CreateIncomingDocumentAssignmentsCommand(
      overrides.incomingDocumentId ?? "doc-123",
      {
        officeType: overrides.officeType ?? OfficeType.DIVISION,
        incomingDocumentRoutingId: routingId,
        noticesOfActions: overrides.noticesOfActions ?? [
          { noticeOfAction: "Review", noticeDescription: "Please review" },
        ],
      },
      overrides.createdById ?? "user-123",
    );
  };

  const createMockRouting = (overrides: Partial<{ id: string; incoming_document_id: string; division_id: string }> = {}) => ({
    id: overrides.id ?? "routing-123",
    incoming_document_id: overrides.incoming_document_id ?? "doc-123",
    division_id: overrides.division_id ?? "division-123",
  });

  describe("execute", () => {
    describe("MAIN office assignments", () => {
      it("should create MAIN office assignments with ONGOING status", async () => {
        const command = createCommand({ officeType: OfficeType.MAIN, incomingDocumentRoutingId: undefined });
        await handler.execute(command);

        expect(incomingActivity.assignmentCreated).toHaveBeenCalledWith(
          expect.any(Object),
          expect.arrayContaining([
            expect.objectContaining({
              officeType: OfficeType.MAIN,
              divisionId: undefined,
              divisionName: undefined,
            }),
          ]),
        );

        expect(counterService.adjustIncomingGlobalCounts).toHaveBeenCalledWith(
          "doc-123",
          expect.objectContaining({ total: 1, ongoing: 1 }),
          expect.any(Object),
        );
        // No routing counter for MAIN
        expect(counterService.adjustIncomingRoutingtCounts).not.toHaveBeenCalled();
      });

      it("should not require routingId for MAIN office type", async () => {
        const command = createCommand({ officeType: OfficeType.MAIN, incomingDocumentRoutingId: undefined });
        await handler.execute(command);

        expect(routingRepository.findByIdForUpdate).not.toHaveBeenCalled();
      });
    });

    describe("DIVISION assignments", () => {
      it("should create DIVISION assignments with PENDING status when routing exists", async () => {
        routingRepository.findByIdForUpdate.mockResolvedValue(createMockRouting());

        const command = createCommand({ officeType: OfficeType.DIVISION });
        await handler.execute(command);

        expect(routingRepository.findByIdForUpdate).toHaveBeenCalledWith("routing-123", expect.any(Object));
        expect(incomingActivity.assignmentCreated).toHaveBeenCalledWith(
          expect.any(Object),
          expect.arrayContaining([
            expect.objectContaining({
              officeType: OfficeType.DIVISION,
              divisionId: "division-123",
              divisionName: "Test Division",
            }),
          ]),
        );

        expect(counterService.adjustIncomingRoutingtCounts).toHaveBeenCalledWith(
          "routing-123",
          expect.objectContaining({ total: 1 }), // PENDING only adds to total
          expect.any(Object),
        );
        expect(counterService.adjustIncomingGlobalCounts).toHaveBeenCalledWith(
          "doc-123",
          expect.objectContaining({ total: 1 }),
          expect.any(Object),
        );
      });

      it("should throw BadRequestException when routingId is missing for DIVISION", async () => {
        // Don't mock findByIdForUpdate - it shouldn't be called
        const command = createCommand({ officeType: OfficeType.DIVISION, incomingDocumentRoutingId: undefined });

        await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
        await expect(handler.execute(command)).rejects.toThrow("Routing ID is required for division assignments.");
        expect(routingRepository.findByIdForUpdate).not.toHaveBeenCalled();
      });

      it("should throw NotFoundException when routing not found", async () => {
        routingRepository.findByIdForUpdate.mockResolvedValue(null);

        const command = createCommand({ officeType: OfficeType.DIVISION });
        await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
        await expect(handler.execute(command)).rejects.toThrow("Incoming document routing not found.");
      });

      it("should throw NotFoundException when routing belongs to different document", async () => {
        routingRepository.findByIdForUpdate.mockResolvedValue(createMockRouting({ incoming_document_id: "other-doc" }));

        const command = createCommand({ officeType: OfficeType.DIVISION });
        await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
        await expect(handler.execute(command)).rejects.toThrow("Incoming document routing not found.");
      });
    });

    describe("common behavior", () => {
      it("should throw NotFoundException when incoming document not found", async () => {
        incomingReadRepository.findById.mockResolvedValue(null);

        const command = createCommand({ officeType: OfficeType.MAIN });
        await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
        await expect(handler.execute(command)).rejects.toThrow("Incoming document not found.");
      });

      it("should trim noticeOfAction and noticeDescription", async () => {
        routingRepository.findByIdForUpdate.mockResolvedValue(createMockRouting());

        const command = createCommand({
          noticesOfActions: [
            { noticeOfAction: "  Review  ", noticeDescription: "  Please review  " },
            { noticeOfAction: "Approve", noticeDescription: null },
          ],
        });

        await handler.execute(command);

        expect(incomingActivity.assignmentCreated).toHaveBeenCalledWith(
          expect.any(Object),
          expect.arrayContaining([
            expect.objectContaining({ noticeOfAction: "Review" }),
            expect.objectContaining({ noticeOfAction: "Approve" }),
          ]),
        );
      });

      it("should return early when no notices to create", async () => {
        const command = createCommand({ officeType: OfficeType.MAIN, noticesOfActions: [] });
        await handler.execute(command);

        expect(incomingActivity.assignmentCreated).not.toHaveBeenCalled();
        expect(counterService.adjustIncomingGlobalCounts).not.toHaveBeenCalled();
        expect(incomingWriteRepository.update).not.toHaveBeenCalled();
      });

      it("should update incoming document updated_at timestamp", async () => {
        routingRepository.findByIdForUpdate.mockResolvedValue(createMockRouting());

        const command = createCommand({ officeType: OfficeType.DIVISION });
        await handler.execute(command);

        expect(incomingWriteRepository.update).toHaveBeenCalledWith(
          "doc-123",
          expect.objectContaining({ updated_at: expect.any(Date) }),
          expect.any(Object),
        );
      });

      it("should create multiple assignments", async () => {
        routingRepository.findByIdForUpdate.mockResolvedValue(createMockRouting());

        const command = createCommand({
          noticesOfActions: [
            { noticeOfAction: "Review", noticeDescription: "First" },
            { noticeOfAction: "Approve", noticeDescription: "Second" },
            { noticeOfAction: "Forward", noticeDescription: "Third" },
          ],
        });

        await handler.execute(command);

        expect(counterService.adjustIncomingRoutingtCounts).toHaveBeenCalledWith(
          "routing-123",
          expect.objectContaining({ total: 3 }),
          expect.any(Object),
        );
        expect(counterService.adjustIncomingGlobalCounts).toHaveBeenCalledWith(
          "doc-123",
          expect.objectContaining({ total: 3 }),
          expect.any(Object),
        );
      });
    });
  });
});