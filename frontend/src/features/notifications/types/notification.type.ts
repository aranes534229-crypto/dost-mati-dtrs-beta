import type {
  NotificationAudience,
  NotificationSortOrder,
  NotificationType,
} from "../enums/notification.enums";

export interface NotificationResponse {
  id: string;
  type: NotificationType;
  audience: NotificationAudience;
  title: string;
  message: string;
  metadata: Record<string, unknown> | null;
  actorId: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface FindNotificationsParams {
  limit?: number;
  type?: NotificationType;
  unreadOnly?: boolean;
  sort?: NotificationSortOrder;
  cursor?: string;
}
