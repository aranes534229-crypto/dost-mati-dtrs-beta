import { Injectable } from "@nestjs/common";
import { EntityManager } from "typeorm";
import { NotificationAudience, NotificationType } from "../enum/notification.enum";
import { NotificationRepository } from "../repository/notification.repository";
import {
  AdminQueueNotificationInput,
  AssignmentNotificationInput,
  BaseDocumentNotificationInput,
  DocumentStatusNotificationInput,
  MainOfficeAssignmentNotificationInput,
  SingleAssignmentNotificationInput,
} from "../types/create-notification.type";

@Injectable()
export class AdminNotificationService {
  constructor(private readonly repository: NotificationRepository) {}

  async notifyIncomingCreated(
    input: BaseDocumentNotificationInput,
    manager?: EntityManager,
  ) {
    return this.repository.create(
      {
        type: NotificationType.INCOMING_CREATED,
        audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
        title: "New Incoming Document",
        message: `A new incoming document has been uploaded. Tracking Code: ${input.documentCode}.`,
        metadata: {
          documentId: input.documentId,
          documentCode: input.documentCode,
          subject: input.subject,
        },
        actorId: input.actorId,
      },
      manager,
    );
  }

  async notifyQueueDocumentCreated(
    input: AdminQueueNotificationInput,
    manager?: EntityManager,
  ) {
    return this.repository.create(
      {
        type: NotificationType.QUEUE_DOCUMENT_CREATED,
        audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
        title: "Incoming Document Awaiting Approval",
        message:
          "A new incoming document has been submitted and is awaiting review and approval.",
        metadata: {
          queueDocumentId: input.queueDocumentId,
          subject: input.subject,
        },
        actorId: input.actorId,
      },
      manager,
    );
  }

  async notifyIncomingCreatedFromQueue(
    input: BaseDocumentNotificationInput,
    manager?: EntityManager,
  ) {
    return this.repository.create(
      {
        type: NotificationType.INCOMING_CREATED_FROM_QUEUE,
        audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
        title: "Incoming Document Created from Queue",
        message: `An incoming document has been created from the queue. Tracking Code: ${input.documentCode}.`,
        metadata: {
          documentId: input.documentId,
          documentCode: input.documentCode,
          subject: input.subject,
        },
        actorId: input.actorId,
      },
      manager,
    );
  }

  async notifyOutgoingCreated(
    input: BaseDocumentNotificationInput,
    manager?: EntityManager,
  ) {
    return this.repository.create(
      {
        type: NotificationType.OUTGOING_CREATED,
        audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
        title: "New Outgoing Document",
        message: `A new outgoing document has been created. Tracking Code: ${input.documentCode}.`,
        metadata: {
          documentId: input.documentId,
          documentCode: input.documentCode,
          subject: input.subject,
        },
        actorId: input.actorId,
      },
      manager,
    );
  }

  async notifyIncomingStatusChanged(
    input: DocumentStatusNotificationInput,
    manager?: EntityManager,
  ) {
    return this.repository.create(
      {
        type: NotificationType.INCOMING_STATUS_CHANGED,
        audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
        title: "Incoming Document Status Updated",
        message: `The status of incoming document ${input.documentCode} changed from ${input.previousStatus} to ${input.newStatus}.`,
        metadata: {
          documentId: input.documentId,
          documentCode: input.documentCode,
          subject: input.subject,
          previousStatus: input.previousStatus,
          newStatus: input.newStatus,
        },
        actorId: input.actorId,
      },
      manager,
    );
  }

  async notifyOutgoingStatusChanged(
    input: DocumentStatusNotificationInput,
    manager?: EntityManager,
  ) {
    return this.repository.create(
      {
        type: NotificationType.OUTGOING_STATUS_CHANGED,
        audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
        title: "Outgoing Document Status Updated",
        message: `The status of outgoing document ${input.documentCode} changed from ${input.previousStatus} to ${input.newStatus}.`,
        metadata: {
          documentId: input.documentId,
          documentCode: input.documentCode,
          subject: input.subject,
          previousStatus: input.previousStatus,
          newStatus: input.newStatus,
        },
        actorId: input.actorId,
      },
      manager,
    );
  }

  async notifyMainOfficeAssignmentCreated(
    input: MainOfficeAssignmentNotificationInput,
    manager?: EntityManager,
  ) {
    if (input.assignmentIds.length === 0) {
      return null;
    }

    const assignmentCount = input.assignmentIds.length;

    return this.repository.create(
      {
        type: NotificationType.MAIN_OFFICE_ASSIGNMENT_CREATED,
        audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
        title: "Main Office Assignment Created",
        message:
          assignmentCount === 1
            ? `A new main office assignment has been created for document ${input.documentCode}.`
            : `${assignmentCount} new main office assignments have been created for document ${input.documentCode}.`,
        metadata: {
          documentId: input.documentId,
          assignmentIds: input.assignmentIds,
          assignmentCount,
          documentCode: input.documentCode,
          subject: input.subject,
        },
        actorId: input.actorId,
      },
      manager,
    );
  }

  async notifyMainOfficeAssignmentActionSubmitted(
    input: SingleAssignmentNotificationInput,
    manager?: EntityManager,
  ) {
    return this.repository.create(
      {
        type: NotificationType.MAIN_OFFICE_ASSIGNMENT_ACTION_SUBMITTED,
        audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
        title: "Main Office Action Submitted",
        message: `A main office action has been submitted for document ${input.documentCode}.`,
        metadata: {
          documentId: input.documentId,
          assignmentId: input.assignmentId,
          documentCode: input.documentCode,
          subject: input.subject,
        },
        actorId: input.actorId,
      },
      manager,
    );
  }

  async notifyDivisionAssignmentActionSubmitted(
    input: AssignmentNotificationInput,
    manager?: EntityManager,
  ) {
    return this.repository.create(
      {
        type: NotificationType.DIVISION_ASSIGNMENT_ACTION_SUBMITTED,
        audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
        title: "Division Action Submitted",
        message: `A division has submitted an action for document ${input.documentCode}.`,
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
