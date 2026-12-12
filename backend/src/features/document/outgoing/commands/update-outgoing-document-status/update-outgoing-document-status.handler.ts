import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DataSource } from "typeorm";
import { AdminNotificationService } from "../../../../notification/services/admin-notification.service";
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
  ) {}

  async execute(command: UpdateOutgoingDocumentStatusCommand): Promise<void> {
    const { id, status, received_by, date_received, changedBy } = command;

    await this.dataSource.transaction(async (manager) => {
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
          "We could not find the incoming document. It may have been moved or deleted.",
        );
      }

      if (!documentFile.code) {
        throw new NotFoundException(
          "This incoming document is missing a tracking code and cannot be processed.",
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

      await this.notification.notifyOutgoingStatusChanged(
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
