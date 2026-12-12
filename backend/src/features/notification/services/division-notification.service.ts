import { Injectable } from "@nestjs/common";
import { EntityManager } from "typeorm";
import { NotificationAudience, NotificationType } from "../enum/notification.enum";
import { NotificationRepository } from "../repository/notification.repository";
import {
  AssignmentNotificationInput,
  BaseDocumentNotificationInput,
  DivisionAssignmentNotificationInput,
  DocumentStatusNotificationInput,
} from "../types/create-notification.type";

@Injectable()
export class DivisionNotificationService {
  constructor(private readonly repository: NotificationRepository) {}

  async notifyDocumentRouted(
    input: BaseDocumentNotificationInput & {
      divisionId: string;
    },
    manager?: EntityManager,
  ) {
    return this.repository.create(
      {
        type: NotificationType.DOCUMENT_ROUTED,
        audience: NotificationAudience.DIVISION,
        title: "New Document Routed",
        message: `A document with tracking code ${input.documentCode} has been routed to your division.`,
        divisionId: input.divisionId,
        metadata: {
          documentId: input.documentId,
          documentCode: input.documentCode,
          subject: input.subject,
          divisionId: input.divisionId,
        },
        actorId: input.actorId,
      },
      manager,
    );
  }

  async notifyDocumentUnrouted(
    input: BaseDocumentNotificationInput & {
      divisionId: string;
    },
    manager?: EntityManager,
  ) {
    return this.repository.create(
      {
        type: NotificationType.DOCUMENT_UNROUTED,
        audience: NotificationAudience.DIVISION,
        title: "Document Unrouted",
        message: `The document with tracking code ${input.documentCode} has been unrouted from your division.`,
        divisionId: input.divisionId,
        metadata: {
          documentId: input.documentId,
          documentCode: input.documentCode,
          subject: input.subject,
          divisionId: input.divisionId,
        },
        actorId: input.actorId,
      },
      manager,
    );
  }

  async notifyDivisionDocumentStatusChanged(
    input: DocumentStatusNotificationInput & {
      divisions: {
        divisionId: string;
        divisionName?: string;
      }[];
    },
    manager?: EntityManager,
  ) {
    if (input.divisions.length === 0) {
      return [];
    }

    return this.repository.createMany(
      input.divisions.map((division) => ({
        type: NotificationType.DIVISION_DOCUMENT_STATUS_CHANGED,
        audience: NotificationAudience.DIVISION,
        title: "Routed Document Status Updated",
        message: `The status of document ${input.documentCode} changed from ${input.previousStatus} to ${input.newStatus}.`,
        divisionId: division.divisionId,
        metadata: {
          documentId: input.documentId,
          documentCode: input.documentCode,
          subject: input.subject,
          divisionId: division.divisionId,
          divisionName: division.divisionName,
          previousStatus: input.previousStatus,
          newStatus: input.newStatus,
        },
        actorId: input.actorId,
      })),
      manager,
    );
  }
  async notifyDivisionAssignmentCreated(
    input: DivisionAssignmentNotificationInput,
    manager?: EntityManager,
  ) {
    if (input.assignmentIds.length === 0) {
      return null;
    }

    const assignmentCount = input.assignmentIds.length;

    return this.repository.create(
      {
        type: NotificationType.DIVISION_ASSIGNMENT_CREATED,
        audience: NotificationAudience.DIVISION,
        title: "New Assignment Received",
        message:
          assignmentCount === 1
            ? `A new assignment has been created for document ${input.documentCode}.`
            : `${assignmentCount} new assignments have been created for document ${input.documentCode}.`,
        divisionId: input.divisionId,
        metadata: {
          documentId: input.documentId,
          assignmentIds: input.assignmentIds,
          assignmentCount,
          documentCode: input.documentCode,
          subject: input.subject,
          divisionId: input.divisionId,
          divisionName: input.divisionName,
        },
        actorId: input.actorId,
      },
      manager,
    );
  }

  async notifyMainOfficeAssignmentActionSubmitted(
    input: AssignmentNotificationInput,
    manager?: EntityManager,
  ) {
    return this.repository.create(
      {
        type: NotificationType.DIVISION_ASSIGNMENT_ACTION_SUBMITTED,
        audience: NotificationAudience.DIVISION,
        title: "Assignment Action Submitted",
        message: `A member of your division has submitted an action taken for document ${input.documentCode}.`,
        divisionId: input.divisionId,
        metadata: {
          documentId: input.documentId,
          assignmentId: input.assignmentId,
          documentCode: input.documentCode,
          subject: input.subject,
          divisionId: input.divisionId,
          divisionName: input.divisionName,
        },
        actorId: input.actorId,
      },
      manager,
    );
  }
}
