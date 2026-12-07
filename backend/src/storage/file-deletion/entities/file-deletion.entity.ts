import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

// bigint columns come back from pg as strings; this keeps them as numbers (epoch ms).
const bigintMs = {
  to: (value?: number | null) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};

@Entity("file_deletion_jobs")
@Index("idx_file_deletion_jobs_due", ["nextAttemptAt"], {
  where: '"failed_at" IS NULL',
})
export class FileDeletionEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "object_key", type: "varchar", length: 1024 })
  objectKey!: string;

  @Column({ type: "int", default: 0 })
  attempts!: number;

  /** Lease / retry time in epoch ms, same convention as your idempotency expires_at. */
  @Column({ name: "next_attempt_at", type: "bigint", transformer: bigintMs })
  nextAttemptAt!: number;

  @Column({ name: "last_error", type: "text", nullable: true })
  lastError!: string | null;

  /** Set when attempts are exhausted (dead letter). */
  @Column({ name: "failed_at", type: "bigint", nullable: true, transformer: bigintMs })
  failedAt!: number | null;

  @Column({
    name: "created_at",
    type: "timestamptz",
    default: () => "now()",
  })
  createdAt!: Date;
}
