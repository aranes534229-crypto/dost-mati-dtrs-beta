import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { S3Service } from "../s3/s3.service";
import { FileDeletionStore } from "./file-deletion.store";

@Injectable()
export class FileDeletionCleanupService {
  private readonly logger = new Logger(FileDeletionCleanupService.name);

  private static readonly BATCH_SIZE = 50;
  private static readonly LEASE_MS = 5 * 60_000;
  private static readonly MAX_ATTEMPTS = 8;

  constructor(
    private readonly store: FileDeletionStore,
    private readonly s3Service: S3Service,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_10AM, { waitForCompletion: true })
  async processPendingDeletions(): Promise<void> {
    try {
      let batch: Awaited<ReturnType<FileDeletionStore["claim"]>>;
      let deleted = 0;

      do {
        batch = await this.store.claim(
          FileDeletionCleanupService.BATCH_SIZE,
          FileDeletionCleanupService.LEASE_MS,
        );

        for (const job of batch) {
          try {
            await this.s3Service.delete(job.objectKey);
            await this.store.complete(job.id);
            deleted++;
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);

            this.logger.warn(
              `S3 delete failed for ${job.objectKey} (attempt ${job.attempts}): ${message}`,
            );

            if (job.attempts >= FileDeletionCleanupService.MAX_ATTEMPTS) {
              this.logger.error(
                `Giving up on S3 object ${job.objectKey} after ${job.attempts} attempts.`,
              );
            }

            await this.store.fail(
              job.id,
              job.attempts,
              message,
              FileDeletionCleanupService.MAX_ATTEMPTS,
            );
          }
        }
      } while (batch.length === FileDeletionCleanupService.BATCH_SIZE);

      if (deleted > 0) {
        this.logger.log(`Deleted ${deleted} S3 object(s) from the deletion queue`);
      }
    } catch (error) {
      this.logger.error(
        "File deletion run failed",
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
