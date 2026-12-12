import { ConflictException, NotFoundException } from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DataSource } from "typeorm";
import { DivisionNotificationService } from "../../../../notification/services/division-notification.service";
import { DivisionService } from "../../../../user/service/division.service";
import { DocumentFileService } from "../../../document-file/service/document-file.service";
import { AssignmentStatus } from "../../enums/assignment-status.enum";
import { IncomingDocumentAssignmentsReadRepository } from "../../repository/incoming-document-assignment-repository/incoming-document-assignment.read.repository";
import { IncomingDocumentsReadRepository } from "../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentRoutingRepository } from "../../repository/incoming-document-routing-repository";
import { IncomingDocumentActivityService } from "../../services/incoming-document-activity.service";
import { DeleteIncomingDocumentRoutingCommand } from "./delete-incoming-document-routing.command";

@CommandHandler(DeleteIncomingDocumentRoutingCommand)
export class DeleteIncomingDocumentRoutingHandler
  implements ICommandHandler<DeleteIncomingDocumentRoutingCommand>
{
  constructor(
    private readonly dataSource: DataSource,
    private readonly routingRepository: IncomingDocumentRoutingRepository,
    private readonly assignmentReadRepository: IncomingDocumentAssignmentsReadRepository,
    private readonly incomingActivity: IncomingDocumentActivityService,
    private readonly divisionService: DivisionService,
    private readonly documentFileService: DocumentFileService,
    private readonly divisionNotification: DivisionNotificationService,
    private readonly incomingRepository: IncomingDocumentsReadRepository,
  ) {}

  async execute(command: DeleteIncomingDocumentRoutingCommand): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const routing = await this.routingRepository.findByIdForUpdate(
        command.routingId,
        manager,
      );

      if (!routing) {
        throw new NotFoundException("Incoming document routing not found.");
      }

      const incomingDocument = await this.incomingRepository.findById(
        routing.incoming_document_id,
        manager,
      );

      if (!incomingDocument) {
        throw new NotFoundException(
          "The requested incoming document could not be found.",
        );
      }
      const division = await this.divisionService.findById(routing.division_id);

      const hasIncompleteAssignments =
        await this.assignmentReadRepository.existsByStatuses(
          routing.incoming_document_id,
          routing.division_id,
          [AssignmentStatus.PENDING, AssignmentStatus.ONGOING],
          manager,
        );

      if (hasIncompleteAssignments) {
        throw new ConflictException(
          "Cannot unroute this division because it still has pending or ongoing assignments.",
        );
      }

      await this.routingRepository.delete(command.routingId, manager);

      await this.incomingActivity.divisionUnrouted(manager, {
        incomingDocumentId: routing.incoming_document_id,
        actorId: command.unrouteBy,
        divisionId: division.id,
        divisionName: division.division_name,
      });

      const documentFile = await this.documentFileService.findById(
        incomingDocument.document_file_id,
        manager,
      );

      await this.divisionNotification.notifyDocumentUnrouted(
        {
          divisionId: routing.division_id,
          documentId: routing.incoming_document_id,
          documentCode: documentFile.code,
          subject: incomingDocument.subject,
          actorId: command.unrouteBy,
        },
        manager,
      );
    });
  }
}
