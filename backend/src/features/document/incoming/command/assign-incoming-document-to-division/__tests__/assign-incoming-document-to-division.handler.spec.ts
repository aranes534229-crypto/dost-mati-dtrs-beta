import { ConflictException, NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource, EntityManager } from "typeorm";
import { DivisionNotificationService } from "../../../../../notification/services/division-notification.service";
import { DivisionService } from "../../../../../user/service/division.service";
import { DocumentFileService } from "../../../../document-file/service/document-file.service";
import { IncomingDocumentAssignmentEntity, OfficeType } from "../../../entities/incoming-document-assignment.entity";
import { AssignmentStatus } from "../../../enums/assignment-status.enum";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { IncomingDocumentRoutingRepository } from "../../../repository/incoming-document-routing-repository";
import { AssignmentCounterService } from "../../../services/assignment-counter.service";
import { IncomingDocumentActivityService } from "../../../services/incoming-document-activity.service";
import { AssignIncomingDocumentToDivisionCommand } from "../assign-incoming-document-to-division.command";
import { AssignIncomingDocumentToDivisionHandler } from "../assign-incoming-document-to-division.handler";

describe("AssignIncomingDocumentToDivisionHandler", () => {
  let handler: AssignIncomingDocumentToDivisionHandler;
  let dataSource: { transaction: jest.Mock };
  let incomingReadRepository: { findById: jest.Mock };
  let incomingWriteRepository: { update: jest.Mock };
  let routingRepository: { exists: jest.Mock; create: jest.Mock; findByIncomingDocumentAndDivision: jest.Mock };
  let divisionService: { findById: jest.Mock };
  let counterService: { createRoutingCount: jest.Mock; adjustDocumentAssignmentCounts: jest.Mock };
  let incomingActivity: { assignmentCreated: jest.Mock; divisionRouted: jest.Mock };
  let divisionNotificationService: { notifyDocumentRouted: jest.Mock };
  let documentFileService: { findById: jest.Mock };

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

    incomingReadRepository = { findById: jest.fn() };
    incomingWriteRepository = { update: jest.fn().mockResolvedValue(true) };
    routingRepository = {
      exists: jest.fn().mockResolvedValue(false),
      create: jest.fn().mockResolvedValue({ id: "routing-id-123" }),
      findByIncomingDocumentAndDivision: jest.fn(),
    };
    divisionService = { findById: jest.fn().mockResolvedValue({ id: "division-123", division_name: "Test Division" }) };
    counterService = {
      createRoutingCount: jest.fn().mockResolvedValue(undefined),
      adjustDocumentAssignmentCounts: jest.fn().mockResolvedValue(undefined),
    };
    incomingActivity = {
      assignmentCreated: jest.fn().mockResolvedValue(undefined),
      divisionRouted: jest.fn().mockResolvedValue(undefined),
    };
    divisionNotificationService = { notifyDocumentRouted: jest.fn().mockResolvedValue(undefined) };
    documentFileService = { findById: jest.fn().mockResolvedValue({ code: "INC-2024-0001" }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssignIncomingDocumentToDivisionHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: IncomingDocumentsReadRepository, useValue: incomingReadRepository },
        { provide: IncomingDocumentsWriteRepository, useValue: incomingWriteRepository },
        { provide: IncomingDocumentRoutingRepository, useValue: routingRepository },
        { provide: DivisionService, useValue: divisionService },
        { provide: AssignmentCounterService, useValue: counterService },
        { provide: IncomingDocumentActivityService, useValue: incomingActivity },
        { provide: DivisionNotificationService, useValue: divisionNotificationService },
        { provide: DocumentFileService, useValue: documentFileService },
      ],
    }).compile();

    handler = module.get<AssignIncomingDocumentToDivisionHandler>(AssignIncomingDocumentToDivisionHandler);
  });

  const createCommand = (overrides: Partial<{
    incomingDocumentId: string;
    divisionId: string;
    noticesOfAction: Array<{ noticeOfAction: string; noticeDescription?: string }>;
    createdById: string;
  }> = {}) => {
    return new AssignIncomingDocumentToDivisionCommand(
      {
        incomingDocumentId: overrides.incomingDocumentId ?? "doc-123",
        divisionId: overrides.divisionId ?? "division-123",
        noticesOfAction: overrides.noticesOfAction ?? [
          { noticeOfAction: "Review", noticeDescription: "Please review" },
        ],
      },
      overrides.createdById ?? "user-123",
    );
  };

  const createMockDocument = () => ({
    id: "doc-123",
    status: "PENDING",
    document_file_id: "file-123",
    subject: "Test Subject",
  });

  describe("execute", () => {
    it("should successfully assign document to division with notices of action", async () => {
      incomingReadRepository.findById.mockResolvedValue(createMockDocument());

      const command = createCommand();
      await handler.execute(command);

      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(incomingReadRepository.findById).toHaveBeenCalledWith("doc-123", expect.any(Object));
      expect(divisionService.findById).toHaveBeenCalledWith("division-123", expect.any(Object));
      expect(routingRepository.exists).toHaveBeenCalledWith("doc-123", "division-123", expect.any(Object));
      expect(routingRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          incoming_document_id: "doc-123",
          division_id: "division-123",
        }),
        expect.any(Object),
      );
      expect(incomingActivity.assignmentCreated).toHaveBeenCalled();
      expect(incomingActivity.divisionRouted).toHaveBeenCalled();
      expect(counterService.createRoutingCount).toHaveBeenCalledWith("routing-id-123", expect.any(Object));
      expect(counterService.adjustDocumentAssignmentCounts).toHaveBeenCalledWith(
        expect.objectContaining({
          incomingDocumentId: "doc-123",
          routingId: "routing-id-123",
          changes: expect.objectContaining({ total: 1 }),
        }),
        expect.any(Object),
      );
      expect(incomingWriteRepository.update).toHaveBeenCalledWith("doc-123", { updated_at: expect.any(Date) }, expect.any(Object));
    });

    it("should throw NotFoundException when incoming document not found", async () => {
      incomingReadRepository.findById.mockResolvedValue(null);

      const command = createCommand();

      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(command)).rejects.toThrow("Incoming document not found.");
    });

    it("should throw ConflictException when routing already exists", async () => {
      incomingReadRepository.findById.mockResolvedValue(createMockDocument());
      routingRepository.exists.mockResolvedValue(true);

      const command = createCommand();

      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toThrow("This Division is already routed to this document");
    });

    it("should create assignments with correct fields including trimmed notice fields", async () => {
      incomingReadRepository.findById.mockResolvedValue(createMockDocument());

      const command = createCommand({
        noticesOfAction: [
          { noticeOfAction: "  Review  ", noticeDescription: "  Please review this  " },
          { noticeOfAction: "Approve", noticeDescription: null },
        ],
      });

      await handler.execute(command);

      expect(incomingActivity.assignmentCreated).toHaveBeenCalledWith(
        expect.any(Object),
        expect.arrayContaining([
          expect.objectContaining({
            noticeOfAction: "Review",
            divisionName: "Test Division",
          }),
          expect.objectContaining({
            noticeOfAction: "Approve",
            divisionName: "Test Division",
          }),
        ]),
      );
    });

    it("should handle empty noticesOfAction array", async () => {
      incomingReadRepository.findById.mockResolvedValue(createMockDocument());

      const command = createCommand({ noticesOfAction: [] });
      await handler.execute(command);

      // When assignmentSum is 0, createCounters returns early and doesn't call adjustDocumentAssignmentCounts
      expect(counterService.adjustDocumentAssignmentCounts).not.toHaveBeenCalled();
      // routingRepository.create and divisionRouted still get called
      expect(routingRepository.create).toHaveBeenCalled();
      expect(incomingActivity.divisionRouted).toHaveBeenCalled();
      // assignmentCreated is called but with empty array, so it returns early internally
      expect(incomingActivity.assignmentCreated).toHaveBeenCalledWith(expect.any(Object), []);
    });

    it("should create divisionRouted activity with correct metadata", async () => {
      incomingReadRepository.findById.mockResolvedValue(createMockDocument());

      const command = createCommand();
      await handler.execute(command);

      expect(incomingActivity.divisionRouted).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          incomingDocumentId: "doc-123",
          actorId: "user-123",
          divisionId: "division-123",
          divisionName: "Test Division",
        }),
      );
    });

    it("should update incoming document updated_at timestamp", async () => {
      incomingReadRepository.findById.mockResolvedValue(createMockDocument());

      const command = createCommand();
      await handler.execute(command);

      expect(incomingWriteRepository.update).toHaveBeenCalledWith(
        "doc-123",
        expect.objectContaining({ updated_at: expect.any(Date) }),
        expect.any(Object),
      );
    });
  });
});