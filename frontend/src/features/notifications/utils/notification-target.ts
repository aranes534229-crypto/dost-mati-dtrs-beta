import { NotificationType } from "../enums/notification.enums";
import type { NotificationResponse } from "../types/notification.type";
import { readString } from "./notification-format";

const ROUTES = {
  incomingDocument: (id: string) => `/incoming-documents/${id}`,
  outgoingDocument: (id: string) => `/outgoing-documents/${id}`,
  document: (id: string) => `/documents/${id}`,
  queue: "/queue",
};

export function resolveNotificationHref(
  notification: NotificationResponse,
): string | null {
  const documentId = readString(notification.metadata, "documentId");

  switch (notification.type) {
    case NotificationType.INCOMING_CREATED:
    case NotificationType.INCOMING_CREATED_FROM_QUEUE:
    case NotificationType.INCOMING_STATUS_CHANGED:
      return documentId ? ROUTES.incomingDocument(documentId) : null;

    case NotificationType.OUTGOING_CREATED:
    case NotificationType.OUTGOING_STATUS_CHANGED:
      return documentId ? ROUTES.outgoingDocument(documentId) : null;

    case NotificationType.QUEUE_DOCUMENT_APPROVED:
    case NotificationType.QUEUE_DOCUMENT_INVALIDATED:
      return ROUTES.queue;

    case NotificationType.USER_ACCESS_CONTROL_CHANGED:
      return null;

    default:
      return documentId ? ROUTES.document(documentId) : null;
  }
}
