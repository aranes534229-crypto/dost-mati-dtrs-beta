import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { NotificationController } from "./controller/notification.controler";
import { NotificationEntity } from "./entities/notification.entity";
import { NotificationOnReadEntity } from "./entities/notification-on-read.entity";
import { NotificationRepository } from "./repository/notification.repository";
import { NotificationOnReadRepository } from "./repository/notification-on-read.repository";
import { AdminNotificationService } from "./services/admin-notification.service";
import { DivisionNotificationService } from "./services/division-notification.service";
import { NotificationService } from "./services/notification.service";
import { NotificationCleanupService } from "./services/notification-cleanup.service";
import { UserNotificationService } from "./services/user-notification.service";
import { FindNotificationsUseCase } from "./usecase/find-notification-usecase";
import { MarkAllNotificationsAsReadUseCase } from "./usecase/mark-all-notification-as-read.usecase";
import { MarkNotificationAsReadUseCase } from "./usecase/mark-notification-as-read.usecase";

@Module({
  imports: [TypeOrmModule.forFeature([NotificationEntity, NotificationOnReadEntity])],
  controllers: [NotificationController],
  providers: [
    NotificationRepository,
    NotificationOnReadRepository,

    AdminNotificationService,
    DivisionNotificationService,
    UserNotificationService,
    NotificationService,

    FindNotificationsUseCase,
    MarkNotificationAsReadUseCase,
    MarkAllNotificationsAsReadUseCase,

    NotificationCleanupService,
  ],
  exports: [
    AdminNotificationService,
    DivisionNotificationService,
    UserNotificationService,
  ],
})
export class NotificationModule {}
