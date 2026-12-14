import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DataSource } from "typeorm";
import { AdminNotificationService } from "../../../../notification/services/admin-notification.service";
import { DivisionNotificationService } from "../../../../notification/services/division-notification.service";
import { NotificationAudience, NotificationType } from "../../../../notification/enum/notification.enum";
import { NotificationRealtimePublisher } from "../../../../notification-realtime/services/notification-realtime-publisher.service";
import { DocumentFileService } from "../../../document-file/service/document-file.service";
import { IncomingDocumentStatus } from "../../entities/incoming-document-entity";
import { IncomingDocumentsReadRepository } from "../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { IncomingDocumentRoutingRepository } from "../../repository/incoming-document-routing-repository";
import { IncomingDocumentStatusRepository } from "../../repository/incoming-document-status-history.repository";
import { IncomingDocumentActivityService } from "../../services/incoming-document-activity.service";
import { UpdateIncomingDocumentStatusCommand } from "./update-incoming-document-status.command";

@CommandHandler(UpdateIncomingDocumentStatusCommand)
@Injectable()
export class UpdateIncomingDocumentStatusHandler
  implements ICommandHandler<UpdateIncomingDocumentStatusCommand>
{
  constructor(
    private readonly dataSource: DataSource,
    private readonly incomingReadRepository: IncomingDocumentsReadRepository,
    private readonly incomingWriteRepository: IncomingDocumentsWriteRepository,
    private readonly statusRepository: IncomingDocumentStatusRepository,
    private readonly routingRepository: IncomingDocumentRoutingRepository,
    private readonly documenrFile: DocumentFileService,

    private readonly incomingDocumentActivityService: IncomingDocumentActivityService,

    private readonly adminNotification: AdminNotificationService,
    private readonly divisionNotification: DivisionNotificationService,
    private readonly notificationRealtimePublisher: NotificationRealtimePublisher,
  ) {}

  async execute(command: UpdateIncomingDocumentStatusCommand): Promise<void> {
    const { incomingDocumentId, statusTo, changedBy, remarks, change_by_division_id } =
      command;

    const result = await this.dataSource.transaction(async (manager) => {
      // If change_by_division_id is provided, the request was initiated by a division user.
      // Validate that the user's assigned division is currently routed to this document.
      await this.validateDivisionRouting(incomingDocumentId, change_by_division_id);

      const incomingDocument = await this.incomingReadRepository.findForUpdate(
        manager,
        incomingDocumentId,
      );

      if (!incomingDocument) {
        throw new NotFoundException("Incoming document not found.");
      }

      const documentFile = await this.documenrFile.findById(
        incomingDocument.document_file_id,
        manager,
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

      const statusFrom = incomingDocument.status;

      const normalizedRemarks = this.validateStatusTransition(
        statusFrom,
        statusTo,
        remarks,
      );

      await this.incomingWriteRepository.update(
        incomingDocumentId,
        { status: statusTo },
        manager,
      );

      await this.statusRepository.createStatusHistory(manager, {
        incoming_document_id: incomingDocumentId,
        status_from: statusFrom,
        status_to: statusTo,
        remarks: normalizedRemarks,
        changed_by: changedBy,
      });

      await this.incomingDocumentActivityService.statusUpdated(manager, {
        incomingDocumentId,
        actorId: changedBy,
        previousStatus: statusFrom,
        newStatus: statusTo,
      });

      const adminNotificationResult = await this.adminNotification.notifyIncomingStatusChanged(
        {
          previousStatus: statusFrom,
          newStatus: statusTo,
          subject: incomingDocument.subject,
          documentId: incomingDocumentId,
          documentCode: documentFile.code,
          actorId: changedBy,
        },
        manager,
      );

      const routedDivisions =
        await this.routingRepository.findAllByIncomingDocumentId(incomingDocumentId);

      const divisionNotificationResults =
        await this.divisionNotification.notifyDivisionDocumentStatusChanged(
          {
            documentId: incomingDocument.id,
            documentCode: documentFile.code,
            subject: incomingDocument.subject,
            actorId: changedBy,
            previousStatus: statusFrom,
            newStatus: incomingDocument.status,
            divisions: routedDivisions.map((routing) => ({
              divisionId: routing.division_id,
              divisionName: routing.division.division_name,
            })),
          },
          manager,
        );
      return {
        adminNotificationResult,
        divisionNotificationResults,
      };
    });

    // Broadcast realtime status-change events so subscribed clients
    // (admins, super admins, and each routed division) invalidate their
    // document queries as soon as the status changes.
    this.notificationRealtimePublisher.publishCreated({
      id: result.adminNotificationResult.id,
      type: NotificationType.INCOMING_STATUS_CHANGED,
      audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
      receiverId: null,
      divisionId: null,
      actorId: changedBy,
    });

    for (const divisionNotification of result.divisionNotificationResults) {
      this.notificationRealtimePublisher.publishCreated({
        id: divisionNotification.id,
        type: NotificationType.DIVISION_DOCUMENT_STATUS_CHANGED,
        audience: NotificationAudience.DIVISION,
        receiverId: null,
        divisionId: divisionNotification.divisionId,
        actorId: changedBy,
      });
    }
  }

  private async validateDivisionRouting(
    incomingDocumentId: string,
    divisionId: string | null,
  ): Promise<void> {
    if (!divisionId) return;

    const isDivisionRouted = await this.routingRepository.exists(
      incomingDocumentId,
      divisionId,
    );

    if (!isDivisionRouted) {
      throw new ForbiddenException(
        "Your division is not currently routed to this document.",
      );
    }
  }

  private validateStatusTransition(
    statusFrom: IncomingDocumentStatus,
    statusTo: IncomingDocumentStatus,
    remarks?: string | null,
  ): string | null {
    const currentRank = this.getStatusRank(statusFrom);
    const targetRank = this.getStatusRank(statusTo);

    if (statusFrom === statusTo) {
      throw new BadRequestException("The incoming document already has this status.");
    }

    const isRollback = targetRank < currentRank;

    const normalizedRemarks = remarks?.trim() || null;

    if (isRollback && !normalizedRemarks) {
      throw new BadRequestException(
        "Remarks are required when rolling back an incoming document status.",
      );
    }

    return normalizedRemarks;
  }

  private getStatusRank(status: IncomingDocumentStatus): number {
    const ranks: Record<IncomingDocumentStatus, number> = {
      [IncomingDocumentStatus.PENDING]: 1,
      [IncomingDocumentStatus.ONGOING]: 2,
      [IncomingDocumentStatus.COMPLETE]: 3,
    };

    const rank = ranks[status];

    if (rank === undefined) {
      throw new BadRequestException("Invalid incoming document status.");
    }

    return rank;
  }
}
