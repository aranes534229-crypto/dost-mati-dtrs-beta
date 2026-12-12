import { NotificationAudience } from "../enum/notification.enum";

export interface NotificationFetchScope {
  userId: string;

  audiences: {
    audience: NotificationAudience;
    divisionId?: string;
    receiverId?: string;
  }[];
}
