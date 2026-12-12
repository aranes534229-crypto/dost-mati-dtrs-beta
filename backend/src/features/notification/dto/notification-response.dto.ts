import { NotificationAudience, NotificationType } from "../enum/notification.enum";

export class NotificationResponseDto {
  id: string;

  type: NotificationType;

  audience: NotificationAudience;

  title: string;

  message: string;

  metadata: Record<string, unknown> | null;

  actorId: string | null;

  isRead: boolean;

  readAt: Date | null;

  createdAt: Date;
}
