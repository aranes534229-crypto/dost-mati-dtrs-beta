import { ConflictException, NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource } from "typeorm";
import { DivisionNotificationService } from "../../../../../notification/services/division-notification.service";
import { DivisionService } from "../../../../../user/service/division.service";
import { DocumentFileService } from "../../../../document-file/service/document-file.service";
import { AssignmentStatus } from "../../../enums/assignment-status.enum";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentAssignmentsReadRepository } from "../../../repository/incoming-document-assignment-repository/incoming-document-assignment.read.repository";
import { IncomingDocumentRoutingRepository } from "../../../repository/incoming-document-routing-repository";
import { IncomingDocumentActivityService } from "../../../services/incoming-document-activity.service";
import { DeleteIncomingDocumentRoutingCommand } from "../delete-incoming-document-routing.command";
import { DeleteIncomingDocumentRoutingHandler } from "../delete-incoming-document-routing.handler";

describe("DeleteIncomingDocumentRoutingHandler", () => {
  let handler: DeleteIncomingDocumentRoutingHandler;
  let dataSource: { transaction: jest.Mock };
  let routingRepository: { findByIdForUpdate: jest.Mock; delete: jest.Mock };
  let assignmentReadRepository: { existsByStatuses: jest.Mock };
  let incomingActivity: { divisionUnrouted: jest.Mock };
  let divisionService: { findById: jest.Mock };
  let incomingRepository: { findById: jest.Mock };
  let documentFileService: { findById: jest.Mock };
  let divisionNotificationService: { notifyDocumentUnrouted: jest.Mock };

  beforeEach(async () => {
    dataSource = {
      transaction: jest.fn().mockImplementation(async (cb: (manager: any) => Promise<unknown>) =>
        cb({}),
      ),
    };

    routingRepository = {
      findByIdForUpdate: jest.fn(),
      delete: jest.fn().mockResolvedValue(true),
    };
    assignmentReadRepository = {
      existsByStatuses: jest.fn().mockResolvedValue(false),
    };
    incomingActivity = { divisionUnrouted: jest.fn().mockResolvedValue(undefined) };
    divisionService = { findById: jest.fn().mockResolvedValue({ id: "division-123", division_name: "Test Division" }) };
    incomingRepository = { findById: jest.fn().mockResolvedValue({ id: "doc-123", document_file_id: "file-123", subject: "Test Subject" }) };
    documentFileService = { findById: jest.fn().mockResolvedValue({ code: "INC-2024-0001" }) };
    divisionNotificationService = { notifyDocumentUnrouted: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeleteIncomingDocumentRoutingHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: IncomingDocumentRoutingRepository, useValue: routingRepository },
        { provide: IncomingDocumentAssignmentsReadRepository, useValue: assignmentReadRepository },
        { provide: IncomingDocumentActivityService, useValue: incomingActivity },
        { provide: DivisionService, useValue: divisionService },
        { provide: IncomingDocumentsReadRepository, useValue: incomingRepository },
        { provide: DocumentFileService, useValue: documentFileService },
        { provide: DivisionNotificationService, useValue: divisionNotificationService },
      ],
    }).compile();

    handler = module.get<DeleteIncomingDocumentRoutingHandler>(DeleteIncomingDocumentRoutingHandler);
  });

  const createCommand = (overrides: Partial<{
    routingId: string;
    unrouteBy: string;
  }> = {}) => {
    return new DeleteIncomingDocumentRoutingCommand(
      overrides.routingId ?? "routing-123",
      overrides.unrouteBy ?? "user-123",
    );
  };

  describe("execute", () => {
    it("should successfully delete routing when no incomplete assignments exist", async () => {
      routingRepository.findByIdForUpdate.mockResolvedValue({
        id: "routing-123",
        incoming_document_id: "doc-123",
        division_id: "division-123",
      });
      assignmentReadRepository.existsByStatuses.mockResolvedValue(false);

      const command = createCommand();
      await handler.execute(command);

      expect(routingRepository.findByIdForUpdate).toHaveBeenCalledWith("routing-123", expect.any(Object));
      expect(divisionService.findById).toHaveBeenCalledWith("division-123");
      expect(assignmentReadRepository.existsByStatuses).toHaveBeenCalledWith(
        "doc-123",
        "division-123",
        [AssignmentStatus.PENDING, AssignmentStatus.ONGOING],
        expect.any(Object),
      );
      expect(routingRepository.delete).toHaveBeenCalledWith("routing-123", expect.any(Object));
      expect(incomingActivity.divisionUnrouted).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          incomingDocumentId: "doc-123",
          actorId: "user-123",
          divisionId: "division-123",
          divisionName: "Test Division",
        }),
      );
    });

    it("should throw NotFoundException when routing not found", async () => {
      routingRepository.findByIdForUpdate.mockResolvedValue(null);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(command)).rejects.toThrow("Incoming document routing not found.");
    });

    it("should throw ConflictException when PENDING assignments exist", async () => {
      routingRepository.findByIdForUpdate.mockResolvedValue({
        id: "routing-123",
        incoming_document_id: "doc-123",
        division_id: "division-123",
      });
      assignmentReadRepository.existsByStatuses.mockResolvedValue(true);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Cannot unroute this division because it still has pending or ongoing assignments.",
      );
    });

    it("should throw ConflictException when ONGOING assignments exist", async () => {
      routingRepository.findByIdForUpdate.mockResolvedValue({
        id: "routing-123",
        incoming_document_id: "doc-123",
        division_id: "division-123",
      });
      assignmentReadRepository.existsByStatuses.mockResolvedValue(true);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
    });
  });
});