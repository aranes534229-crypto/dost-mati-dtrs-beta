import { Injectable, NotFoundException } from "@nestjs/common";
import { Repository } from "typeorm";
import { Role } from "../../../auth/authorization/enum/roles.enum";
import { NotificationEntity } from "../entities/notification.entity";
import { NotificationAudience } from "../enum/notification.enum";
import { NotificationOnReadRepository } from "../repository/notification-on-read.repository";

export interface MarkNotificationAsReadInput {
  notificationId: string;
  userId: string;
  role: Role;
  divisionId: string | null;
}

@Injectable()
export class NotificationOnReadService {
  constructor(
    private readonly notificationOnReadRepository: NotificationOnReadRepository,
    private readonly notificationRepository: Repository<NotificationEntity>,
  ) {}

  async markAsRead(input: MarkNotificationAsReadInput): Promise<void> {
    const { notificationId, userId, role, divisionId } = input;

    const notification = await this.notificationRepository
      .createQueryBuilder("notification")
      .where("notification.id = :notificationId", { notificationId })
      .andWhere(this.buildAccessCondition(role, divisionId), {
        userId,
        divisionId,
        userAudience: NotificationAudience.USER,
        divisionAudience: NotificationAudience.DIVISION,
        adminAudience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
      })
      .getOne();

    if (!notification) {
      throw new NotFoundException("Notification not found.");
    }

    const existingRead =
      await this.notificationOnReadRepository.findByNotificationAndReader(
        notificationId,
        userId,
      );

    if (existingRead) {
      return;
    }

    await this.notificationOnReadRepository.create(notificationId, userId);
  }

  private buildAccessCondition(role: Role, divisionId: string | null): string {
    const conditions: string[] = [];

    if (
      role === Role.Admin ||
      role === Role.SuperAdmin ||
      role === Role.ReceiverOfficer
    ) {
      conditions.push(`(
        notification.audience = :userAudience
        AND notification.receiver_id = :userId
      )`);
    }

    if (role === Role.Division && divisionId) {
      conditions.push(`(
        notification.audience = :divisionAudience
        AND notification.division_id = :divisionId
      )`);
    }

    if (role === Role.Admin || role === Role.SuperAdmin) {
      conditions.push(`
        notification.audience = :adminAudience
      `);
    }

    return conditions.length > 0 ? `(${conditions.join(" OR ")})` : "1 = 0";
  }
}
