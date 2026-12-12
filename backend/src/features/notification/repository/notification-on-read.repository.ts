import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, SelectQueryBuilder } from "typeorm";
import { NotificationEntity } from "../entities/notification.entity";
import { NotificationOnReadEntity } from "../entities/notification-on-read.entity";

@Injectable()
export class NotificationOnReadRepository {
  constructor(
    @InjectRepository(NotificationOnReadEntity)
    private readonly repository: Repository<NotificationOnReadEntity>,
  ) {}

  async create(notificationId: string, readerId: string): Promise<void> {
    await this.repository
      .createQueryBuilder()
      .insert()
      .into(NotificationOnReadEntity)
      .values({
        notificationId,
        readerId,
      })
      .orIgnore()
      .execute();
  }

  async markAllAsRead(
    readerId: string,
    accessibleNotificationsQuery: SelectQueryBuilder<NotificationEntity>,
  ): Promise<void> {
    const [selectQuery, parameters] = accessibleNotificationsQuery
      .select("notification.id", "notificationId")
      .getQueryAndParameters();

    const readerParameter = `$${parameters.length + 1}`;

    await this.repository.query(
      `
      INSERT INTO notification_on_read (
        notification_id,
        reader_id
      )
      SELECT
        accessible."notificationId",
        ${readerParameter}
      FROM (${selectQuery}) AS accessible
      WHERE NOT EXISTS (
        SELECT 1
        FROM notification_on_read existing
        WHERE existing.notification_id = accessible."notificationId"
          AND existing.reader_id = ${readerParameter}
      )
      ON CONFLICT (notification_id, reader_id) DO NOTHING
    `,
      [...parameters, readerId],
    );
  }

  async findByNotificationAndReader(
    notificationId: string,
    readerId: string,
  ): Promise<NotificationOnReadEntity | null> {
    return this.repository.findOne({
      where: {
        notificationId,
        readerId,
      },
    });
  }
}
