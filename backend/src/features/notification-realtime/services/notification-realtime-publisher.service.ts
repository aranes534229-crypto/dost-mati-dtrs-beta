import { Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import {
  NotificationAudience,
  NotificationType,
} from "../../notification/enum/notification.enum";
import { NotificationEvents } from "../constants/notification-events.constant";
import { NotificationCreatedEvent } from "../dto/notification-created.event";

@Injectable()
export class NotificationRealtimePublisher {
  constructor(private readonly eventEmitter: EventEmitter2) {}
  publishCreated(notification: {
    id: string;
    type: NotificationType;
    audience: NotificationAudience;
    receiverId: string | null;
    divisionId: string | null;
    actorId: string | null;
  }): void {
    const event: NotificationCreatedEvent = {
      notificationId: notification.id,
      type: notification.type,
      audience: notification.audience,
      receiverId: notification.receiverId,
      divisionId: notification.divisionId,
      actorId: notification.actorId,
    };

    this.eventEmitter.emit(NotificationEvents.CREATED, event);
  }

  publishIncomingDocumentAssignmentCreated(event: {
    documentId: string;
    divisionId: string | null;
    officeType: string;
    actorId: string | null;
    excludeRooms: string[];
  }): void {
    this.eventEmitter.emit(
      NotificationEvents.INCOMING_DOCUMENT_ON_CHANGE_LISTENER,
      event,
    );
  }
}
