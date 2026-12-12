import { Injectable } from "@nestjs/common";
import { NotificationRepository } from "../repository/notification.repository";
import { NotificationAccessScope } from "../types/notification-access-scope";

@Injectable()
export class NotificationService {
  constructor(private readonly notificationRepository: NotificationRepository) {}

  async hasUnreadNotifications(scope: NotificationAccessScope): Promise<boolean> {
    return this.notificationRepository.hasUnread(scope);
  }
}
