import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource } from "typeorm";
import { AdminNotificationService } from "../../../../../notification/services/admin-notification.service";
import { DivisionNotificationService } from "../../../../../notification/services/division-notification.service";
import { DocumentFileService } from "../../../../document-file/service/document-file.service";
import { IncomingDocumentStatus } from "../../../entities/incoming-document-entity";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { IncomingDocumentRoutingRepository } from "../../../repository/incoming-document-routing-repository";
import { IncomingDocumentStatusRepository } from "../../../repository/incoming-document-status-history.repository";
import { IncomingDocumentActivityService } from "../../../services/incoming-document-activity.service";
import { UpdateIncomingDocumentStatusCommand } from "../update-incoming-document-status.command";
import { UpdateIncomingDocumentStatusHandler } from "../update-incoming-document-status.handler";

describe("UpdateIncomingDocumentStatusHandler", () => {
  let handler: UpdateIncomingDocumentStatusHandler;
  let dataSource: { transaction: jest.Mock };
  let incomingReadRepository: { findForUpdate: jest.Mock };
  let incomingWriteRepository: { update: jest.Mock };
  let statusRepository: { createStatusHistory: jest.Mock };
  let routingRepository: { exists: jest.Mock };
  let incomingDocumentActivityService: { statusUpdated: jest.Mock };
  let documentFileService: { findById: jest.Mock };
  let adminNotificationService: { notifyIncomingStatusChanged: jest.Mock };
  let divisionNotificationService: { notifyDivisionDocumentStatusChanged: jest.Mock };

  beforeEach(async () => {
    const mockManager = {
      save: jest.fn().mockResolvedValue([]),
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
    } as any;

    dataSource = {
      transaction: jest.fn().mockImplementation(async (cb: (manager: any) => Promise<unknown>) =>
        cb(mockManager),
      ),
    };

    incomingReadRepository = { findForUpdate: jest.fn() };
    incomingWriteRepository = { update: jest.fn().mockResolvedValue(true) };
    statusRepository = { createStatusHistory: jest.fn().mockResolvedValue(undefined) };
    routingRepository = { exists: jest.fn().mockResolvedValue(true), findAllByIncomingDocumentId: jest.fn().mockResolvedValue([]) };
    incomingDocumentActivityService = { statusUpdated: jest.fn().mockResolvedValue(undefined) };
    documentFileService = { findById: jest.fn().mockResolvedValue({ code: "INC-2024-0001" }) };
    adminNotificationService = { notifyIncomingStatusChanged: jest.fn().mockResolvedValue(undefined) };
    divisionNotificationService = {
      notifyDivisionDocumentStatusChanged: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateIncomingDocumentStatusHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: IncomingDocumentsReadRepository, useValue: incomingReadRepository },
        { provide: IncomingDocumentsWriteRepository, useValue: incomingWriteRepository },
        { provide: IncomingDocumentStatusRepository, useValue: statusRepository },
        { provide: IncomingDocumentRoutingRepository, useValue: routingRepository },
        { provide: DocumentFileService, useValue: documentFileService },
        { provide: IncomingDocumentActivityService, useValue: incomingDocumentActivityService },
        { provide: AdminNotificationService, useValue: adminNotificationService },
        { provide: DivisionNotificationService, useValue: divisionNotificationService },
      ],
    }).compile();

    handler = module.get<UpdateIncomingDocumentStatusHandler>(UpdateIncomingDocumentStatusHandler);
  });

  const createCommand = (overrides: Partial<{
    incomingDocumentId: string;
    statusTo: IncomingDocumentStatus;
    changedBy: string;
    remarks: string | null;
    change_by_division_id: string | null;
  }> = {}) => {
    return new UpdateIncomingDocumentStatusCommand(
      overrides.incomingDocumentId ?? "doc-123",
      overrides.statusTo ?? IncomingDocumentStatus.ONGOING,
      overrides.changedBy ?? "user-123",
      overrides.change_by_division_id ?? null,
      "remarks" in overrides ? overrides.remarks : "Status updated",
    );
  };

  describe("execute", () => {
    it("should successfully update status from PENDING to ONGOING", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: IncomingDocumentStatus.PENDING,
        document_file_id: "file-123",
        subject: "Test Subject",
      });

      const command = createCommand({ statusTo: IncomingDocumentStatus.ONGOING });
      await handler.execute(command);

      expect(incomingWriteRepository.update).toHaveBeenCalledWith(
        "doc-123",
        { status: IncomingDocumentStatus.ONGOING },
        expect.any(Object),
      );
      expect(statusRepository.createStatusHistory).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          incoming_document_id: "doc-123",
          status_from: IncomingDocumentStatus.PENDING,
          status_to: IncomingDocumentStatus.ONGOING,
          remarks: "Status updated",
          changed_by: "user-123",
        }),
      );
      expect(incomingDocumentActivityService.statusUpdated).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          incomingDocumentId: "doc-123",
          actorId: "user-123",
          previousStatus: IncomingDocumentStatus.PENDING,
          newStatus: IncomingDocumentStatus.ONGOING,
        }),
      );
    });

    it("should successfully update status from ONGOING to COMPLETE", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: IncomingDocumentStatus.ONGOING,
        document_file_id: "file-123",
        subject: "Test Subject",
      });

      const command = createCommand({ statusTo: IncomingDocumentStatus.COMPLETE });
      await handler.execute(command);

      expect(incomingWriteRepository.update).toHaveBeenCalledWith(
        "doc-123",
        { status: IncomingDocumentStatus.COMPLETE },
        expect.any(Object),
      );
    });

    it("should throw NotFoundException when document not found", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue(null);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(command)).rejects.toThrow("Incoming document not found.");
    });

    it("should throw BadRequestException when status is already the same", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: IncomingDocumentStatus.ONGOING,
        document_file_id: "file-123",
        subject: "Test Subject",
      });

      const command = createCommand({ statusTo: IncomingDocumentStatus.ONGOING });
      await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
      await expect(handler.execute(command)).rejects.toThrow("The incoming document already has this status.");
    });

    it("should throw BadRequestException when rolling back without remarks", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: IncomingDocumentStatus.COMPLETE,
        document_file_id: "file-123",
        subject: "Test Subject",
      });

      const command = createCommand({ statusTo: IncomingDocumentStatus.ONGOING, remarks: null });
      await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
      await expect(handler.execute(command)).rejects.toThrow("Remarks are required when rolling back an incoming document status.");

      // Verify findForUpdate was called during execution
      expect(incomingReadRepository.findForUpdate).toHaveBeenCalled();
    });

    it("should allow rollback when remarks are provided", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: IncomingDocumentStatus.COMPLETE,
        document_file_id: "file-123",
        subject: "Test Subject",
      });

      const command = createCommand({ statusTo: IncomingDocumentStatus.ONGOING, remarks: "Rollback reason" });
      await handler.execute(command);

      expect(statusRepository.createStatusHistory).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          status_from: IncomingDocumentStatus.COMPLETE,
          status_to: IncomingDocumentStatus.ONGOING,
          remarks: "Rollback reason",
        }),
      );
    });

    it("should throw ForbiddenException when division user's division is not routed", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: IncomingDocumentStatus.PENDING,
        document_file_id: "file-123",
        subject: "Test Subject",
      });
      routingRepository.exists.mockResolvedValue(false);

      const command = createCommand({ change_by_division_id: "division-123" });
      await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
      await expect(handler.execute(command)).rejects.toThrow("Your division is not currently routed to this document.");
    });

    it("should skip division validation when change_by_division_id is null", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: IncomingDocumentStatus.PENDING,
        document_file_id: "file-123",
        subject: "Test Subject",
      });

      const command = createCommand({ change_by_division_id: null });
      await handler.execute(command);

      expect(routingRepository.exists).not.toHaveBeenCalled();
    });

    it("should trim remarks", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: IncomingDocumentStatus.PENDING,
        document_file_id: "file-123",
        subject: "Test Subject",
      });

      const command = createCommand({ remarks: "  Updated status  " });
      await handler.execute(command);

      // Check that createStatusHistory was called with the manager and an object containing trimmed remarks
      expect(statusRepository.createStatusHistory).toHaveBeenCalled();
      const callArgs = statusRepository.createStatusHistory.mock.calls[0];
      expect(callArgs[1]).toEqual(
        expect.objectContaining({
          remarks: "Updated status",
          changed_by: "user-123",
          incoming_document_id: "doc-123",
          status_from: "pending",
          status_to: "ongoing",
        }),
      );
    });

    it("should set remarks to null when only whitespace", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: IncomingDocumentStatus.PENDING,
        document_file_id: "file-123",
        subject: "Test Subject",
      });

      const command = createCommand({ remarks: "   " });
      await handler.execute(command);

      expect(statusRepository.createStatusHistory).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ remarks: null }),
      );
    });

    it("should throw BadRequestException for invalid status", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: IncomingDocumentStatus.PENDING,
        document_file_id: "file-123",
        subject: "Test Subject",
      });

      const command = createCommand({ statusTo: "INVALID_STATUS" as IncomingDocumentStatus });
      await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
      await expect(handler.execute(command)).rejects.toThrow("Invalid incoming document status.");
    });
  });
});