import { Injectable } from "@nestjs/common";
import { EntityManager } from "typeorm";
import { IncomingDocumentActivityType } from "../enums/incoming-document-activity-type.enum";
import { IncomingDocumentActivityRepository } from "../repository/incoming-document-activity.repository";
import {
  ActivityActor,
  AssignmentActionActivity,
  AssignmentActivity,
  DivisionActivity,
  StatusUpdatedActivity,
} from "../types/incoming-document-activity.type";

@Injectable()
export class IncomingDocumentActivityService {
  constructor(private readonly activityRepository: IncomingDocumentActivityRepository) {}

  async statusUpdated(
    manager: EntityManager,
    data: StatusUpdatedActivity,
  ): Promise<void> {
    await this.activityRepository.createMany(manager, [
      {
        ...this.getBase(data),
        activityType: IncomingDocumentActivityType.STATUS_UPDATED,
        description: `Document status changed from ${data.previousStatus} to ${data.newStatus}`,
        metadata: {
          previousStatus: data.previousStatus,
          newStatus: data.newStatus,
        },
      },
    ]);
  }

  async divisionRouted(manager: EntityManager, data: DivisionActivity): Promise<void> {
    await this.activityRepository.createMany(manager, [
      {
        ...this.getBase(data),
        activityType: IncomingDocumentActivityType.DIVISION_ROUTED,
        description: `Document routed to ${data.divisionName}`,
        metadata: {
          divisionId: data.divisionId,
          divisionName: data.divisionName,
        },
      },
    ]);
  }

  async divisionUnrouted(manager: EntityManager, data: DivisionActivity): Promise<void> {
    await this.activityRepository.createMany(manager, [
      {
        ...this.getBase(data),
        activityType: IncomingDocumentActivityType.DIVISION_UNROUTED,
        description: `Document unrouted from ${data.divisionName}`,
        metadata: {
          divisionId: data.divisionId,
          divisionName: data.divisionName,
        },
      },
    ]);
  }

  async assignmentCreated(
    manager: EntityManager,
    data: AssignmentActivity[],
  ): Promise<void> {
    if (data.length === 0) {
      return;
    }

    await this.activityRepository.createMany(
      manager,
      data.map((item) => ({
        ...this.getBase(item),
        activityType: IncomingDocumentActivityType.ASSIGNMENT_CREATED,
        description:
          item.officeType === "MAIN"
            ? "Main office assignment created"
            : `Assignment created for ${item.divisionName ?? "a division"}`,
        metadata: {
          assignmentId: item.assignmentId,
          officeType: item.officeType,
          divisionId: item.divisionId,
          divisionName: item.divisionName,
          noticeOfAction: item.noticeOfAction,
        },
      })),
    );
  }

  async assignmentAcknowledged(
    manager: EntityManager,
    data: AssignmentActivity,
  ): Promise<void> {
    await this.activityRepository.createMany(manager, [
      {
        ...this.getBase(data),
        activityType: IncomingDocumentActivityType.ASSIGNMENT_ACKNOWLEDGED,
        description:
          data.officeType === "MAIN"
            ? "Main office assignment acknowledged"
            : `Assignment acknowledged by ${data.divisionName}`,
        metadata: {
          assignmentId: data.assignmentId,
          officeType: data.officeType,
          divisionId: data.divisionId,
          divisionName: data.divisionName,
          noticeOfAction: data.noticeOfAction,
        },
      },
    ]);
  }

  async assignmentActionTaken(
    manager: EntityManager,
    data: AssignmentActionActivity,
  ): Promise<void> {
    await this.activityRepository.createMany(manager, [
      {
        ...this.getBase(data),
        activityType: IncomingDocumentActivityType.ASSIGNMENT_ACTION_TAKEN,
        description:
          data.officeType === "MAIN"
            ? "Main office submitted an action taken"
            : `${data.divisionName} submitted an action taken`,
        metadata: {
          assignmentId: data.assignmentId,
          officeType: data.officeType,
          divisionId: data.divisionId,
          divisionName: data.divisionName,
          actionTaken: data.actionTaken,
        },
      },
    ]);
  }

  async assignmentDeleted(
    manager: EntityManager,
    data: AssignmentActivity,
  ): Promise<void> {
    await this.activityRepository.createMany(manager, [
      {
        ...this.getBase(data),
        activityType: IncomingDocumentActivityType.ASSIGNMENT_DELETED,
        description:
          data.officeType === "MAIN"
            ? "Main office assignment deleted"
            : `Assignment for ${data.divisionName} deleted`,
        metadata: {
          assignmentId: data.assignmentId,
          officeType: data.officeType,
          divisionId: data.divisionId,
          divisionName: data.divisionName,
          noticeOfAction: data.noticeOfAction,
        },
      },
    ]);
  }

  private getBase(data: ActivityActor) {
    return {
      incomingDocumentId: data.incomingDocumentId,
      actorId: data.actorId,
    };
  }
}
