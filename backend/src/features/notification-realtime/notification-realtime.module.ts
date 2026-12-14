import { Module } from "@nestjs/common";
import { AuthenticationModule } from "../../auth/authentication/authentication.module";
import { NotificationSocketAuthService } from "./auth/notification-socket-auth.service";
import { NotificationGateway } from "./gateways/notification.gateway";
import { IncomingOnChangeListener } from "./listeners/incoming-document-assignment-changed.listener";
import { NotificationCreatedListener } from "./listeners/notificaiton-created.listener.service";
import { NotificationRealtimeService } from "./services/notification-realtime.service";
import { NotificationRealtimePublisher } from "./services/notification-realtime-publisher.service";

@Module({
  imports: [AuthenticationModule],
  providers: [
    NotificationGateway,
    NotificationSocketAuthService,
    NotificationRealtimePublisher,
    NotificationRealtimeService,
    NotificationCreatedListener,
    IncomingOnChangeListener,
  ],
  exports: [NotificationRealtimePublisher, NotificationGateway],
})
export class NotificationRealtimeModule {}
