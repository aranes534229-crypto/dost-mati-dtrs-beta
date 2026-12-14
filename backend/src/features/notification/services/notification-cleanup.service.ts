import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { DataSource } from "typeorm";

@Injectable()
export class NotificationCleanupService {
  private readonly logger = new Logger(NotificationCleanupService.name);

  private static readonly BATCH_SIZE = 1000;

  constructor(private readonly dataSource: DataSource) {}

  @Cron(CronExpression.EVERY_1ST_DAY_OF_MONTH_AT_MIDNIGHT, {
    waitForCompletion: true,
  })
  async cleanupExpiredNotifications(): Promise<void> {
    const startedAt = Date.now();

    let totalDeleted = 0;
    let deleted: number;

    do {
      const deletedRows: Array<{ id: string }> = await this.dataSource.query(
        `
            WITH expired_notifications AS (
              SELECT id
              FROM notifications
              WHERE created_at < CURRENT_TIMESTAMP - INTERVAL '12 months'
              ORDER BY created_at ASC, id ASC
              LIMIT $1
            )
            DELETE FROM notifications AS notification
            USING expired_notifications AS expired
            WHERE notification.id = expired.id
            RETURNING notification.id
          `,
        [NotificationCleanupService.BATCH_SIZE],
      );

      deleted = deletedRows.length;
      totalDeleted += deleted;
    } while (deleted === NotificationCleanupService.BATCH_SIZE);

    const duration = Date.now() - startedAt;

    if (totalDeleted > 0) {
      this.logger.log(
        `Deleted ${totalDeleted} expired notifications. Duration: ${duration}ms`,
      );
    } else {
      this.logger.log(`No expired notifications found. Duration: ${duration}ms`);
    }
  }
}
