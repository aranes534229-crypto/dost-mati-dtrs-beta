import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DataSource } from "typeorm";
import {
  NotificationAudience,
  NotificationType,
} from "../../../../notification/enum/notification.enum";
import { AdminNotificationService } from "../../../../notification/services/admin-notification.service";
import { NotificationRealtimePublisher } from "../../../../notification-realtime/services/notification-realtime-publisher.service";
import { DocumentFileService } from "../../../document-file/service/document-file.service";
import {
  OutgoingDocumentEntity,
  OutgoingDocumentStatus,
} from "../../entities/outgoing-document-entity";
import { OutgoingDocumentReadRepository } from "../../repository/outgoing-documents.read.repository";
import { OutgoingDocumentWriteRepository } from "../../repository/outgoing-documents.write.repository";
import { UpdateOutgoingDocumentStatusCommand } from "./update-outgoing-document-status.command";

@Injectable()
@CommandHandler(UpdateOutgoingDocumentStatusCommand)
export class UpdateOutgoingDocumentStatusHandler
  implements ICommandHandler<UpdateOutgoingDocumentStatusCommand>
{
  constructor(
    private readonly dataSource: DataSource,
    private readonly outgoingDocumentWriteRepository: OutgoingDocumentWriteRepository,
    private readonly outgoingDocumenrReadRepository: OutgoingDocumentReadRepository,
    private readonly notification: AdminNotificationService,
    private readonly documentFile: DocumentFileService,
    private readonly realtimePublisher: NotificationRealtimePublisher,
  ) {}

  async execute(command: UpdateOutgoingDocumentStatusCommand): Promise<void> {
    const { id, status, received_by, date_received, changedBy } = command;

    const result = await this.dataSource.transaction(async (manager) => {
      const outgoingDocument = await this.outgoingDocumenrReadRepository.findForUpdate(
        manager,
        id,
      );

      if (!outgoingDocument) {
        throw new NotFoundException("Outgoing document not found.");
      }

      this.validateStatusTransition(outgoingDocument.status, status);

      const documentFile = await this.documentFile.findById(
        outgoingDocument.document_file_id,
        manager,
      );

      if (!documentFile) {
        throw new NotFoundException(
          "We could not find the outgoing document file. It may have been moved or deleted.",
        );
      }

      if (!documentFile.code) {
        throw new NotFoundException(
          "This outgoing document is missing a tracking code and cannot be processed.",
        );
      }

      const partialEntity: Partial<OutgoingDocumentEntity> = {
        status,
      };

      if (status === OutgoingDocumentStatus.COMPLETED) {
        if (!received_by?.trim()) {
          throw new BadRequestException(
            "Received by is required when completing an outgoing document.",
          );
        }

        if (!date_received) {
          throw new BadRequestException(
            "Date received is required when completing an outgoing document.",
          );
        }

        partialEntity.received_by = received_by.trim();
        partialEntity.date_received = date_received;
      }

      const updated = await this.outgoingDocumentWriteRepository.update(
        manager,
        id,
        partialEntity,
      );

      if (!updated) {
        throw new ConflictException("Outgoing document could not be updated.");
      }

      const notification = await this.notification.notifyOutgoingStatusChanged(
        {
          previousStatus: outgoingDocument.status,
          newStatus: status,
          documentId: outgoingDocument.id,
          documentCode: documentFile.code,
          subject: outgoingDocument.subject,
          actorId: changedBy,
        },
        manager,
      );

      return {
        notificationId: notification.id,
      };
    });

    // Publish only after the database transaction successfully commits.
    this.realtimePublisher.publishCreated({
      id: result.notificationId,
      type: NotificationType.OUTGOING_STATUS_CHANGED,
      audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
      receiverId: null,
      divisionId: null,
      actorId: changedBy,
    });
  }

  private validateStatusTransition(
    currentStatus: OutgoingDocumentStatus,
    newStatus: OutgoingDocumentStatus,
  ): void {
    const allowedTransitions: Record<
      OutgoingDocumentStatus,
      OutgoingDocumentStatus | null
    > = {
      [OutgoingDocumentStatus.FOR_RELEASE]: OutgoingDocumentStatus.RELEASED,

      [OutgoingDocumentStatus.RELEASED]: OutgoingDocumentStatus.COMPLETED,

      [OutgoingDocumentStatus.COMPLETED]: null,
    };

    if (currentStatus === newStatus) {
      throw new BadRequestException("Outgoing document already has this status.");
    }

    const allowedNextStatus = allowedTransitions[currentStatus];

    if (allowedNextStatus === null) {
      throw new ConflictException(
        "Completed outgoing documents cannot change their status.",
      );
    }

    if (newStatus !== allowedNextStatus) {
      throw new BadRequestException(
        `Invalid status transition. Cannot change status from '${currentStatus}' to '${newStatus}'.`,
      );
    }
  }
}
