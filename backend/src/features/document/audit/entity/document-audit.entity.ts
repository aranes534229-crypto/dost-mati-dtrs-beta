import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { UserEntity } from "../../../user/entities/user.entity";

export enum DocumentAuditEvent {
  CREATED_FROM_QUEUE = "created_from_queue",
  CREATED = "created",
  ARCHIVED = "archived",
  DELETED = "deleted",
}

export enum DocumentAuditDirection {
  INCOMING = "incoming",
  OUTGOING = "outgoing",
}

@Entity("document_audits")
@Index("idx_document_audits_created_at", ["created_at", "id"])
@Index("idx_document_audits_tracking_code", ["tracking_code"])
@Index("idx_document_audits_actor_id", ["actor_id"])
@Index("idx_document_audits_direction_event", ["direction", "event"])
export class DocumentAuditEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  // Document snapshot
  @Column({ type: "uuid", nullable: true })
  document_id!: string | null;

  @Column({ type: "varchar", length: 32 })
  tracking_code!: string;

  @Column({
    type: "enum",
    enum: DocumentAuditDirection,
    enumName: "document_audit_direction_enum",
  })
  direction!: DocumentAuditDirection;

  @Column({ type: "text" })
  subject!: string;

  // Event information
  @Column({
    type: "enum",
    enum: DocumentAuditEvent,
    enumName: "document_audit_event_enum",
  })
  event!: DocumentAuditEvent;

  // Actor reference
  @Column({ type: "uuid", nullable: true })
  actor_id!: string | null;

  @ManyToOne(() => UserEntity, {
    nullable: true,
    onDelete: "SET NULL",
  })
  @JoinColumn({
    name: "actor_id",
    referencedColumnName: "id",
  })
  actor!: UserEntity | null;

  @CreateDateColumn({
    type: "timestamptz",
    default: () => "CURRENT_TIMESTAMP",
  })
  created_at!: Date;
}
