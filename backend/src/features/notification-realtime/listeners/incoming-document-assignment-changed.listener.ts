import { Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { NotificationEvents } from "../constants/notification-events.constant";
import type { IncomingDocumentAssignmentChangedEvent } from "../dto/incoming-document-assignment-changed.event";
import { NotificationGateway } from "../gateways/notification.gateway";

@Injectable()
export class IncomingOnChangeListener {
  constructor(private readonly notificationGateway: NotificationGateway) {}

  @OnEvent(NotificationEvents.INCOMING_DOCUMENT_ON_CHANGE_LISTENER, {
    suppressErrors: true,
  })
  handleIncomingDocumentAssignmentCreated(
    event: IncomingDocumentAssignmentChangedEvent,
  ): void {
    this.notificationGateway.notifyIncomingDocumentChanged(
      event.documentId,
      {
        documentId: event.documentId,
        divisionId: event.divisionId,
        actorId: event.actorId,
      },
      event.excludeRooms,
    );
  }
}
