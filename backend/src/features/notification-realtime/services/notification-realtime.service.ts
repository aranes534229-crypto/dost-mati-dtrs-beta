import { Injectable, Logger } from "@nestjs/common";
import { NotificationAudience } from "../../notification/enum/notification.enum";
import { NotificationRooms } from "../constants/notifiation-rooms.constant";
import { NotificationCreatedEvent } from "../dto/notification-created.event";
import { NotificationGateway } from "../gateways/notification.gateway";

@Injectable()
export class NotificationRealtimeService {
  private readonly logger = new Logger(NotificationRealtimeService.name);

  constructor(private readonly notificationGateway: NotificationGateway) {}

  notifyCreated(event: NotificationCreatedEvent): void {
    const payload = {
      notificationId: event.notificationId,
      type: event.type,
    };

    switch (event.audience) {
      case NotificationAudience.ADMIN_AND_SUPER_ADMIN:
        this.notificationGateway.broadcastToRooms(
          [NotificationRooms.admin(), NotificationRooms.superAdmin()],
          payload,
          event.actorId,
        );
        break;

      case NotificationAudience.DIVISION:
        if (!event.divisionId) {
          this.logger.warn(
            `Division notification ${event.notificationId} has no divisionId.`,
          );
          return;
        }

        this.notificationGateway.broadcastToRooms(
          [NotificationRooms.division(event.divisionId)],
          payload,
          event.actorId,
        );
        break;

      case NotificationAudience.USER:
        if (!event.receiverId) {
          this.logger.warn(
            `User notification ${event.notificationId} has no receiverId.`,
          );
          return;
        }

        this.notificationGateway.broadcastToRooms(
          [NotificationRooms.user(event.receiverId)],
          payload,
        );
        break;

      default:
        this.logger.warn(
          `Unsupported notification audience for ${event.notificationId}.`,
        );
    }
  }
}
