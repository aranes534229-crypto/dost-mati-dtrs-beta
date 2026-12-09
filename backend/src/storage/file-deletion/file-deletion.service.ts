// src/storage/file-deletion/file-deletion.service.ts
import { Injectable, Logger } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";
import { S3Service } from "../s3/s3.service";
import { FileDeletionStore } from "./file-deletion.store";

/**
 * Safety net for uploads that happen before the database rows exist.
 *
 *   const jobId = await files.protectUpload(key);   // before upload
 *   ...upload + transaction...
 *   await files.confirmUpload(manager, jobId);      // last step IN the transaction
 *   ...catch: await files.cleanupFailedUpload(key, jobId);
 */
@Injectable()
export class FileDeletionJobService {
  private readonly logger = new Logger(FileDeletionJobService.name);

  /** Must comfortably exceed the longest possible upload + transaction. */
  static readonly ORPHAN_GRACE_MS = 15 * 60_000;

  constructor(
    private readonly store: FileDeletionStore,
    private readonly s3Service: S3Service,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Registers a delayed deletion on its own connection, BEFORE the upload.
   * If the process dies or the transaction rolls back, this job removes the orphan.
   */
  protectUpload(objectKey: string): Promise<string> {
    return this.store.enqueue(
      this.dataSource.manager,
      objectKey,
      FileDeletionJobService.ORPHAN_GRACE_MS,
    );
  }

  /**
   * Cancels the safety net. Call as the LAST step inside the transaction so the
   * cancel commits (or rolls back) together with the document rows.
   */
  confirmUpload(manager: EntityManager, jobId: string): Promise<void> {
    return this.store.cancel(manager, jobId);
  }

  /**
   * Best-effort fast path for the catch block. Never throws: if anything fails
   * here, the safety-net job is still queued and will remove the orphan.
   * Pass uploadAttempted = false when the failure happened before any upload;
   * deleting a key that was never uploaded is harmless, so true is the safe default.
   */
  async cleanupFailedUpload(
    objectKey: string,
    jobId: string,
    uploadAttempted = true,
  ): Promise<void> {
    try {
      if (uploadAttempted) {
        await this.s3Service.delete(objectKey);
      }

      // Nothing left to clean up (or the delete succeeded): drop the safety net.
      await this.store.cancel(this.dataSource.manager, jobId);
    } catch (cleanupError) {
      this.logger.warn(
        `Immediate cleanup of ${objectKey} failed; the scheduled deletion job will retry. ` +
          (cleanupError instanceof Error ? cleanupError.message : String(cleanupError)),
      );
    }
  }
}
