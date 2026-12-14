import {
  NotificationAudience,
  NotificationType,
} from "../../notification/enum/notification.enum";

export interface NotificationCreatedEvent {
  notificationId: string;
  type: NotificationType;
  audience: NotificationAudience;
  receiverId: string | null;
  divisionId: string | null;
  actorId: string | null;
}
