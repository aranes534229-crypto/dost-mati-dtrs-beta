import type { NotificationType } from "../../features/realtime/types/notification-socket.types";

export interface NotificationChangedPayload {
  notificationId: string;
  type: NotificationType;
}

export interface IncomingAssignmentChangedPayload {
  documentId: string;
  divisionId: string | null;
  officeType: string;
  actorId: string | null;
}

export type NotificationSocketStatus = "connecting" | "connected" | "disconnected";
