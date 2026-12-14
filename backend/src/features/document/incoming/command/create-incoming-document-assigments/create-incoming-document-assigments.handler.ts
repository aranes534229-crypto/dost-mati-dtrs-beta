import { BadRequestException, NotFoundException } from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DataSource, EntityManager } from "typeorm";
import { NotificationEntity } from "../../../../notification/entities/notification.entity";
import {
  NotificationAudience,
  NotificationType,
} from "../../../../notification/enum/notification.enum";
import { AdminNotificationService } from "../../../../notification/services/admin-notification.service";
import { DivisionNotificationService } from "../../../../notification/services/division-notification.service";
import { NotificationRealtimePublisher } from "../../../../notification-realtime/services/notification-realtime-publisher.service";
import { NotificationRooms } from "../../../../notification-realtime/constants/notifiation-rooms.constant";
import { DivisionEntity } from "../../../../user/entities/division.entity";
import { DivisionService } from "../../../../user/service/division.service";
import { DocumentFileService } from "../../../document-file/service/document-file.service";
import {
  IncomingDocumentAssignmentEntity,
  OfficeType,
} from "../../entities/incoming-document-assignment.entity";
import { AssignmentStatus } from "../../enums/assignment-status.enum";
import { IncomingDocumentsReadRepository } from "../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { IncomingDocumentRoutingRepository } from "../../repository/incoming-document-routing-repository";
import { AssignmentCounterService } from "../../services/assignment-counter.service";
import { IncomingDocumentActivityService } from "../../services/incoming-document-activity.service";
import { CreateIncomingDocumentAssignmentsCommand } from "./create-incoming-document-assigments.command";

@CommandHandler(CreateIncomingDocumentAssignmentsCommand)
export class CreateIncomingDocumentAssignmentsHandler
  implements ICommandHandler<CreateIncomingDocumentAssignmentsCommand>
{
  constructor(
    private readonly dataSource: DataSource,
    private readonly incomingReadRepository: IncomingDocumentsReadRepository,
    private readonly incomingWriteRepository: IncomingDocumentsWriteRepository,
    private readonly routingRepository: IncomingDocumentRoutingRepository,
    private readonly counterService: AssignmentCounterService,
    private readonly incomingActivity: IncomingDocumentActivityService,
    private readonly divisionService: DivisionService,
    private readonly documentFile: DocumentFileService,
    private readonly adminNotification: AdminNotificationService,
    private readonly divisionNotification: DivisionNotificationService,
    private readonly realtimePublisher: NotificationRealtimePublisher,
  ) {}

  async execute(command: CreateIncomingDocumentAssignmentsCommand): Promise<void> {
    const { incomingDocumentId, dto, createdById } = command;

    const result = await this.dataSource.transaction(async (manager) => {
      await this.validateIncomingDocument(incomingDocumentId, manager);
      const incomingDocument = await this.incomingReadRepository.findForUpdate(
        manager,
        incomingDocumentId,
      );

      if (!incomingDocument) throw new NotFoundException("Document does not exist");

      const documentFile = await this.documentFile.findById(
        incomingDocument.document_file_id,
      );

      if (!documentFile) {
        throw new NotFoundException(
          "We could not find the incoming document. It may have been moved or deleted.",
        );
      }

      if (!documentFile.code) {
        throw new NotFoundException(
          "This incoming document is missing a tracking code and cannot be processed.",
        );
      }

      const context = await this.resolveAssignmentContext(
        incomingDocumentId,
        dto.officeType,
        dto.incomingDocumentRoutingId,
        manager,
      );

      const assignmentsToCreate = this.buildAssignments(
        incomingDocumentId,
        createdById,
        dto.officeType,
        dto.noticesOfActions,
        context,
      );

      if (assignmentsToCreate.length === 0) {
        return;
      }

      const createdAssignments = await manager.save(
        IncomingDocumentAssignmentEntity,
        assignmentsToCreate,
      );

      const assignmentIds = createdAssignments.map((ass) => ass.id);

      const assignmentType = assignmentsToCreate[0].office_type;
      let division: DivisionEntity | undefined;
      let adminNotificationId: string | null = null;
      let divisionNotificationId: string | null = null;
      if (assignmentType === OfficeType.DIVISION && context.divisionId) {
        division = await this.divisionService.findById(context.divisionId);

        const notification =
          await this.divisionNotification.notifyDivisionAssignmentCreated(
            {
              divisionId: context.divisionId,
              divisionName: division.division_name,
              assignmentIds,
              documentId: incomingDocument.id,
              documentCode: documentFile.code,
              subject: incomingDocument.subject,
              actorId: createdById,
            },
            manager,
          );

        divisionNotificationId = notification?.id ?? null;
      } else if (assignmentType === OfficeType.MAIN) {
        const adminNotif = await this.adminNotification.notifyMainOfficeAssignmentCreated(
          {
            assignmentIds,
            documentId: incomingDocument.id,
            documentCode: documentFile.code,
            subject: incomingDocument.subject,
            actorId: createdById,
          },
          manager,
        );

        adminNotificationId = adminNotif?.actorId ?? null;
      }

      await this.incomingActivity.assignmentCreated(
        manager,
        createdAssignments.map((assignment) => ({
          incomingDocumentId: assignment.incoming_document_id,
          actorId: createdById,
          assignmentId: assignment.id,
          officeType: assignment.office_type,
          divisionId: division?.id,
          noticeOfAction: assignment.notice_of_action,
          divisionName: division?.division_name,
        })),
      );

      await this.adjustCounters(
        incomingDocumentId,
        context.routingId,
        createdAssignments.length,
        context.status,
        manager,
      );

      await this.updateIncomingDocument(incomingDocumentId, manager);
      return {
        adminNotificationId,
        divisionNotificationId,
        divisionId: context.divisionId,
        officeType: assignmentsToCreate[0].office_type,
      };
    });

    // No assignments were created.
    if (!result) {
      return;
    }

    // Publish admin notification after transaction commit.
    if (result.adminNotificationId)
      this.realtimePublisher.publishCreated({
        id: result.adminNotificationId,
        type: NotificationType.MAIN_OFFICE_ASSIGNMENT_CREATED,
        audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
        receiverId: null,
        divisionId: null,
        actorId: createdById,
      });

    // Publish division notification only for division assignments.
    if (result.divisionNotificationId && result.divisionId) {
      this.realtimePublisher.publishCreated({
        id: result.divisionNotificationId,
        type: NotificationType.DIVISION_ASSIGNMENT_CREATED,
        audience: NotificationAudience.DIVISION,
        receiverId: null,
        divisionId: result.divisionId,
        actorId: createdById,
      });
    }

    // Compute the Socket.IO rooms whose members already receive a notification
    // for this assignment creation, so they are excluded from the
    // incoming-room emission (they refetch via `notification:changed` instead).
    // Everyone else still gets the incoming-room event so no viewer is left
    // with stale data. Excluding by room name keeps this O(1) regardless of
    // how many users are in each room.
    const excludeRooms = this.computeExcludeRooms(result, createdById);

    // Publish an incoming-document assignment created event so every socket
    // currently viewing this document (joined via the `incoming:<documentId>`
    // room) invalidates its details-page queries. Rooms already addressed by a
    // notification are excluded to avoid a duplicate invalidation.
    this.realtimePublisher.publishIncomingDocumentAssignmentCreated({
      documentId: incomingDocumentId,
      divisionId: result.divisionId ?? null,
      officeType: result.officeType!,
      actorId: createdById,
      excludeRooms,
    });
  }

  /**
   * Returns the Socket.IO room names whose members already receive a
   * notification for this assignment creation, plus the actor's self room.
   * Main office assignments notify every admin and super admin (via
   * `role:admin` / `role:super_admin`); division assignments notify every
   * member of the target division (via `division:<divisionId>`).
   */
  private computeExcludeRooms(
    result: {
      divisionId: string | null;
      officeType: OfficeType | undefined;
    },
    actorId: string,
  ): string[] {
    const excludeRooms = new Set<string>();

    if (result.officeType === OfficeType.MAIN) {
      excludeRooms.add(NotificationRooms.admin());
      excludeRooms.add(NotificationRooms.superAdmin());
    } else if (result.officeType === OfficeType.DIVISION && result.divisionId) {
      excludeRooms.add(NotificationRooms.division(result.divisionId));
    }

    // Never send the actor their own incoming-room invalidation.
    if (actorId) {
      excludeRooms.add(NotificationRooms.self(actorId));
    }

    return Array.from(excludeRooms);
  }

  private async validateIncomingDocument(
    incomingDocumentId: string,
    manager: EntityManager,
  ): Promise<void> {
    const incomingDocument = await this.incomingReadRepository.findById(
      incomingDocumentId,
      manager,
    );

    if (!incomingDocument) {
      throw new NotFoundException("Incoming document not found.");
    }
  }

  private async resolveAssignmentContext(
    incomingDocumentId: string,
    officeType: OfficeType,
    routingId: string | undefined,
    manager: EntityManager,
  ): Promise<{
    divisionId: string | null;
    routingId: string | null;
    status: AssignmentStatus;
  }> {
    if (officeType === OfficeType.MAIN) {
      return {
        divisionId: null,
        routingId: null,
        status: AssignmentStatus.ONGOING,
      };
    }

    if (!routingId) {
      throw new BadRequestException("Routing ID is required for division assignments.");
    }

    const routing = await this.routingRepository.findByIdForUpdate(routingId, manager);

    if (!routing || routing.incoming_document_id !== incomingDocumentId) {
      throw new NotFoundException("Incoming document routing not found.");
    }

    return {
      divisionId: routing.division_id,
      routingId: routing.id,
      status: AssignmentStatus.PENDING,
    };
  }

  private buildAssignments(
    incomingDocumentId: string,
    createdById: string,
    officeType: OfficeType,
    notices: CreateIncomingDocumentAssignmentsCommand["dto"]["noticesOfActions"],
    context: {
      divisionId: string | null;
      routingId: string | null;
      status: AssignmentStatus;
    },
  ): Partial<IncomingDocumentAssignmentEntity>[] {
    return notices.map((notice) => ({
      incoming_document_id: incomingDocumentId,
      division_id: context.divisionId,
      office_type: officeType,
      notice_of_action: notice.noticeOfAction.trim(),
      notice_description: notice.noticeDescription?.trim() || null,
      created_by_id: createdById,
      status: context.status,
    }));
  }

  private async adjustCounters(
    incomingDocumentId: string,
    routingId: string | null,
    assignmentCount: number,
    status: AssignmentStatus,
    manager: EntityManager,
  ): Promise<void> {
    if (assignmentCount === 0) return;

    const changes = AssignmentCounterService.createAssignmentChanges(
      assignmentCount,
      status,
    );

    if (routingId) {
      await this.counterService.adjustIncomingRoutingtCounts(routingId, changes, manager);
    }

    await this.counterService.adjustIncomingGlobalCounts(
      incomingDocumentId,
      changes,
      manager,
    );
  }

  private async updateIncomingDocument(
    incomingDocumentId: string,
    manager: EntityManager,
  ): Promise<void> {
    await this.incomingWriteRepository.update(
      incomingDocumentId,
      { updated_at: new Date() },
      manager,
    );
  }
}
