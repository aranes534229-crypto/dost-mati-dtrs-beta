import { Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { NotificationEvents } from "../constants/notification-events.constant";
import type { NotificationCreatedEvent } from "../dto/notification-created.event";
import { NotificationRealtimeService } from "../services/notification-realtime.service";

@Injectable()
export class NotificationCreatedListener {
  constructor(
    private readonly notificationRealtimeService: NotificationRealtimeService,
  ) {}

  @OnEvent(NotificationEvents.CREATED, {
    suppressErrors: true,
  })
  handleNotificationCreated(event: NotificationCreatedEvent): void {
    this.notificationRealtimeService.notifyCreated(event);
  }
}
