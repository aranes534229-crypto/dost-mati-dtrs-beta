import { ConflictException, NotFoundException } from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DataSource, EntityManager } from "typeorm";
import { DivisionNotificationService } from "../../../../notification/services/division-notification.service";
import { DivisionService } from "../../../../user/service/division.service";
import { DocumentFileService } from "../../../document-file/service/document-file.service";
import {
  IncomingDocumentAssignmentEntity,
  OfficeType,
} from "../../entities/incoming-document-assignment.entity";
import { AssignmentStatus } from "../../enums/assignment-status.enum";
import { mapIncomingDocumentError } from "../../exceptions/incoming-document-error.mapper";
import { IncomingDocumentsReadRepository } from "../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { IncomingDocumentRoutingRepository } from "../../repository/incoming-document-routing-repository";
import { AssignmentCounterService } from "../../services/assignment-counter.service";
import { IncomingDocumentActivityService } from "../../services/incoming-document-activity.service";
import { AssignIncomingDocumentToDivisionCommand } from "./assign-incoming-document-to-division.command";

@CommandHandler(AssignIncomingDocumentToDivisionCommand)
export class AssignIncomingDocumentToDivisionHandler
  implements ICommandHandler<AssignIncomingDocumentToDivisionCommand>
{
  constructor(
    private readonly dataSource: DataSource,
    private readonly incomingWriteRepository: IncomingDocumentsWriteRepository,
    private readonly incomingReadRepository: IncomingDocumentsReadRepository,
    private readonly routingRepository: IncomingDocumentRoutingRepository,
    private readonly divisionService: DivisionService,
    private readonly counterService: AssignmentCounterService,
    private readonly incomingActivity: IncomingDocumentActivityService,
    private readonly divisionNotification: DivisionNotificationService,
    private readonly documentFile: DocumentFileService,
  ) {}

  async execute(command: AssignIncomingDocumentToDivisionCommand) {
    const { dto, createdById } = command;

    const noticesOfAction = dto.noticesOfAction ?? [];

    try {
      return await this.dataSource.transaction(async (manager) => {
        const incomingDocument = await this.incomingReadRepository.findById(
          dto.incomingDocumentId,
          manager,
        );

        if (!incomingDocument) {
          throw new NotFoundException("Incoming document not found.");
        }

        // fetches the division on business level, throws NotFound if division does not exist
        const division = await this.divisionService.findById(dto.divisionId, manager);

        const isRoutingExist = await this.routingRepository.exists(
          dto.incomingDocumentId,
          dto.divisionId,
          manager,
        );

        if (isRoutingExist) {
          throw new ConflictException("This Division is already routed to this document");
        }

        const newRouting = await this.routingRepository.create(
          {
            incoming_document_id: dto.incomingDocumentId,
            division_id: dto.divisionId,
          },
          manager,
        );

        const assignments: Partial<IncomingDocumentAssignmentEntity>[] =
          noticesOfAction.map((notice) => ({
            incoming_document_id: dto.incomingDocumentId,
            division_id: dto.divisionId,
            office_type: OfficeType.DIVISION,
            notice_of_action: notice.noticeOfAction.trim(),
            notice_description: notice.noticeDescription?.trim() || null,
            created_by_id: createdById,
          }));

        const createdAssignments = await manager.save(
          IncomingDocumentAssignmentEntity,
          assignments,
        );

        await this.incomingActivity.assignmentCreated(
          manager,
          createdAssignments.map((as) => ({
            incomingDocumentId: dto.incomingDocumentId,
            actorId: createdById,
            assignmentId: as.id,
            officeType: as.office_type,
            divisionId: dto.divisionId,
            noticeOfAction: as.notice_of_action,
            divisionName: division.division_name,
          })),
        );

        await this.createCounters(
          {
            incomingId: dto.incomingDocumentId,
            routingId: newRouting.id,
            assignmentSum: dto.noticesOfAction?.length ?? 0,
          },
          manager,
        );

        await this.incomingWriteRepository.update(
          dto.incomingDocumentId,
          { updated_at: new Date() },
          manager,
        );

        await this.incomingActivity.divisionRouted(manager, {
          incomingDocumentId: dto.incomingDocumentId,
          actorId: createdById,
          divisionId: dto.divisionId,
          divisionName: division.division_name,
        });

        const documentFile = await this.documentFile.findById(
          incomingDocument.document_file_id,
          manager,
        );

        await this.divisionNotification.notifyDocumentRouted(
          {
            divisionId: dto.divisionId,
            documentId: incomingDocument.id,
            documentCode: documentFile.code ?? "",
            subject: incomingDocument.subject,
            actorId: createdById,
          },
          manager,
        );
      });
    } catch (error) {
      const mapped = mapIncomingDocumentError(error);

      if (mapped) {
        throw mapped;
      }

      throw error;
    }
  }

  private async createCounters(
    payload: { incomingId: string; routingId: string; assignmentSum: number },
    manager: EntityManager,
  ): Promise<void> {
    // during incoming creation incoming counter is created along the way, here
    // we are routing a new division, thus we create routing counter.
    const { incomingId, routingId, assignmentSum } = payload;

    await this.counterService.createRoutingCount(routingId, manager);

    if (assignmentSum === 0) return;

    // New division assignments are created in PENDING, so only `total` grows;
    // `ongoing` does not grow until a division user starts the assignment.
    const changes = AssignmentCounterService.createAssignmentChanges(
      assignmentSum,
      AssignmentStatus.PENDING,
    );
    await this.counterService.adjustDocumentAssignmentCounts(
      {
        incomingDocumentId: incomingId,
        routingId,
        changes,
      },
      manager,
    );
  }
}
