import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";
import { FileDeletionEntity } from "./entities/file-deletion.entity";

export interface ClaimedFileDeletion {
  id: string;
  objectKey: string;
  attempts: number;
}

@Injectable()
export class FileDeletionStore {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Inserts a deletion request. Returns its id so callers can cancel it later.
   * delayMs postpones the first attempt (used for upload safety nets).
   */
  async enqueue(manager: EntityManager, objectKey: string, delayMs = 0): Promise<string> {
    const result = await manager.insert(FileDeletionEntity, {
      objectKey,
      nextAttemptAt: Date.now() + delayMs,
    });

    return result.identifiers[0].id as string;
  }

  async cancel(manager: EntityManager, id: string): Promise<void> {
    await manager.delete(FileDeletionEntity, { id });
  }

  /**
   * Atomically claims due rows. The claim pushes next_attempt_at forward
   * (a lease), so a crashed worker's rows become due again automatically,
   * and SKIP LOCKED keeps concurrent instances from claiming the same rows.
   */
  async claim(limit: number, leaseMs: number): Promise<ClaimedFileDeletion[]> {
    const now = Date.now();

    const result: unknown = await this.dataSource.query(
      `
      UPDATE file_deletion_jobs
      SET next_attempt_at = $1,
          attempts = attempts + 1
      WHERE id IN (
        SELECT id
        FROM file_deletion_jobs
        WHERE failed_at IS NULL
          AND next_attempt_at <= $2
        ORDER BY next_attempt_at
        LIMIT $3
        FOR UPDATE SKIP LOCKED
      )
      RETURNING id, object_key AS "objectKey", attempts
      `,
      [now + leaseMs, now, limit],
    );

    // The pg driver returns [rows, affectedCount] for UPDATE ... RETURNING.
    const rows = Array.isArray(result) && Array.isArray(result[0]) ? result[0] : result;
    return rows as ClaimedFileDeletion[];
  }

  async complete(id: string): Promise<void> {
    await this.dataSource.manager.delete(FileDeletionEntity, { id });
  }

  /** Schedules a retry with exponential backoff, or dead-letters the row. */
  async fail(
    id: string,
    attempts: number,
    error: string,
    maxAttempts: number,
  ): Promise<void> {
    const now = Date.now();
    const backoffMs = Math.min(2 ** attempts * 30_000, 60 * 60_000);

    await this.dataSource.manager.update(
      FileDeletionEntity,
      { id },
      {
        lastError: error.slice(0, 1000),
        nextAttemptAt: now + backoffMs,
        ...(attempts >= maxAttempts ? { failedAt: now } : {}),
      },
    );
  }
}
