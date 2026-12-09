import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DataSource } from "typeorm";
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
  ) {}

  async execute(command: UpdateOutgoingDocumentStatusCommand): Promise<void> {
    const { id, status, received_by, date_received } = command;

    await this.dataSource.transaction(async (manager) => {
      const outgoingDocument = await this.outgoingDocumenrReadRepository.findForUpdate(
        manager,
        id,
      );

      if (!outgoingDocument) {
        throw new NotFoundException("Outgoing document not found.");
      }

      this.validateStatusTransition(outgoingDocument.status, status);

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
