import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DataSource, EntityManager } from "typeorm";
import { DivisionService } from "../../../../user/service/division.service";
import {
  IncomingDocumentAssignmentEntity,
  OfficeType,
} from "../../entities/incoming-document-assignment.entity";
import { AssignmentStatus } from "../../enums/assignment-status.enum";
import { IncomingDocumentAssignmentsReadRepository } from "../../repository/incoming-document-assignment-repository/incoming-document-assignment.read.repository";
import { IncomingDocumentAssignmentsWriteRepository } from "../../repository/incoming-document-assignment-repository/incoming-document-assignment.write.repository";
import { IncomingDocumentRoutingRepository } from "../../repository/incoming-document-routing-repository";
import { AssignmentCounterService } from "../../services/assignment-counter.service";
import { IncomingDocumentActivityService } from "../../services/incoming-document-activity.service";
import { StartIncomingDocumentAssignmentCommand } from "./start-incoming-document-assignment.command";

@CommandHandler(StartIncomingDocumentAssignmentCommand)
@Injectable()
export class StartIncomingDocumentAssignmentHandler
  implements ICommandHandler<StartIncomingDocumentAssignmentCommand>
{
  constructor(
    private readonly dataSource: DataSource,
    private readonly readRepository: IncomingDocumentAssignmentsReadRepository,
    private readonly writeRepository: IncomingDocumentAssignmentsWriteRepository,
    private readonly routingRepository: IncomingDocumentRoutingRepository,
    private readonly counterService: AssignmentCounterService,
    private readonly activityService: IncomingDocumentActivityService,
    private readonly divisionService: DivisionService,
  ) {}

  async execute(command: StartIncomingDocumentAssignmentCommand): Promise<void> {
    const { assignmentId, divisionId, actorId } = command;

    if (!divisionId) {
      throw new ForbiddenException("Only division users can perform this action.");
    }

    await this.dataSource.transaction(async (manager) => {
      const assignment = await this.getAssignmentOrThrow(assignmentId, manager);

      await this.validateAssignment(assignment, divisionId, manager);

      await this.startAssignment(assignmentId, manager);

      await this.updateCounters(assignment, manager);

      await this.logAcknowledgement(assignment, divisionId, actorId, manager);
    });
  }

  private async getAssignmentOrThrow(
    assignmentId: string,
    manager: EntityManager,
  ): Promise<IncomingDocumentAssignmentEntity> {
    const assignment = await this.readRepository.findById(assignmentId, manager);

    if (!assignment) {
      throw new NotFoundException(
        "Assignment does not exist. Please refresh the page and try again.",
      );
    }

    return assignment;
  }

  private async validateAssignment(
    assignment: IncomingDocumentAssignmentEntity,
    divisionId: string,
    manager: EntityManager,
  ): Promise<void> {
    this.validatePendingStatus(assignment);

    await this.validateNoOngoingAssignment(
      assignment.incoming_document_id,
      divisionId,
      manager,
    );
  }

  private validatePendingStatus(assignment: IncomingDocumentAssignmentEntity): void {
    if (assignment.status !== AssignmentStatus.PENDING) {
      throw new ConflictException(
        `Cannot start assignment. Its current status is ${assignment.status}.`,
      );
    }
  }

  private async validateNoOngoingAssignment(
    incomingDocumentId: string,
    divisionId: string,
    manager: EntityManager,
  ): Promise<void> {
    const exists = await this.readRepository.existsOngoingDivisionAssignment(
      incomingDocumentId,
      divisionId,
      manager,
    );

    if (exists) {
      throw new ConflictException(
        "This division already has an ongoing assignment for this document. Complete the existing assignment before starting another one.",
      );
    }
  }

  private async startAssignment(
    assignmentId: string,
    manager: EntityManager,
  ): Promise<void> {
    const wasUpdated = await this.writeRepository.updatePendingToOngoing(
      assignmentId,
      manager,
    );

    if (!wasUpdated) {
      throw new ConflictException(
        "Unable to start assignment. Its status may have changed. Please refresh the page and try again.",
      );
    }
  }

  private async updateCounters(
    assignment: IncomingDocumentAssignmentEntity,
    manager: EntityManager,
  ): Promise<void> {
    const changes = AssignmentCounterService.statusTransitionChanges(
      assignment.status,
      AssignmentStatus.ONGOING,
    );

    const routingId = await this.resolveRoutingId(assignment, manager);

    if (routingId) {
      await this.counterService.adjustIncomingRoutingtCounts(routingId, changes, manager);
    }

    await this.counterService.adjustIncomingGlobalCounts(
      assignment.incoming_document_id,
      changes,
      manager,
    );
  }

  private async resolveRoutingId(
    assignment: IncomingDocumentAssignmentEntity,
    manager: EntityManager,
  ): Promise<string | null> {
    if (assignment.office_type !== OfficeType.DIVISION || !assignment.division_id) {
      return null;
    }

    const routing = await this.routingRepository.findByIncomingDocumentAndDivision(
      assignment.incoming_document_id,
      assignment.division_id,
      manager,
    );

    return routing?.id ?? null;
  }

  private async logAcknowledgement(
    assignment: IncomingDocumentAssignmentEntity,
    divisionId: string,
    actorId: string,
    manager: EntityManager,
  ): Promise<void> {
    const division = await this.divisionService.findById(divisionId);

    await this.activityService.assignmentAcknowledged(manager, {
      incomingDocumentId: assignment.incoming_document_id,
      assignmentId: assignment.id,
      actorId,
      officeType: assignment.office_type,
      divisionId,
      divisionName: division.division_name,
      noticeOfAction: assignment.notice_of_action,
    });
  }
}
