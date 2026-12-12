import { Injectable } from "@nestjs/common";
import { EntityManager } from "typeorm";
import { NotificationAudience, NotificationType } from "../enum/notification.enum";
import { NotificationRepository } from "../repository/notification.repository";
import {
  QueueNotificationInput,
  UserAccessControlNotificationInput,
} from "../types/create-notification.type";

@Injectable()
export class UserNotificationService {
  constructor(private readonly repository: NotificationRepository) {}

  async notifyUserAccessControlChanged(
    input: UserAccessControlNotificationInput,
    manager?: EntityManager,
  ) {
    return this.repository.create(
      {
        type: NotificationType.USER_ACCESS_CONTROL_CHANGED,
        audience: NotificationAudience.USER,
        title: "Access Permissions Updated",
        message: "Your account access permissions have been updated.",
        receiverId: input.receiverId,
        actorId: input.actorId,
      },
      manager,
    );
  }

  async notifyQueueDocumentApproved(
    input: QueueNotificationInput,
    manager?: EntityManager,
  ) {
    return this.repository.create(
      {
        type: NotificationType.QUEUE_DOCUMENT_APPROVED,
        audience: NotificationAudience.USER,
        title: "Queue Document Approved",
        message: `Your queue document has been approved for validation.`,
        receiverId: input.receiverId,
        metadata: {
          queueDocumentId: input.queueDocumentId,
          subject: input.subject,
        },
        actorId: input.actorId,
      },
      manager,
    );
  }

  async notifyQueueDocumentInvalidated(
    input: QueueNotificationInput,
    manager?: EntityManager,
  ) {
    return this.repository.create(
      {
        type: NotificationType.QUEUE_DOCUMENT_INVALIDATED,
        audience: NotificationAudience.USER,
        title: "Queue Document Invalidated",
        message: `Your queue document has been invalidated.`,
        receiverId: input.receiverId,
        metadata: {
          queueDocumentId: input.queueDocumentId,
          subject: input.subject,
        },
        actorId: input.actorId,
      },
      manager,
    );
  }
}
