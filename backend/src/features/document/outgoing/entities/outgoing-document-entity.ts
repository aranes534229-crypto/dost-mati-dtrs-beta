import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { UserEntity } from "../../../user/entities/user.entity";
import { DocumentFileEntity } from "../../document-file/entities/document-file.entity";

export enum OutgoingDocumentStatus {
  FOR_RELEASE = "for_release",
  RELEASED = "released",
  COMPLETED = "completed",
}

@Entity("outgoing_documents")
@Index("idx_outgoing_documents_active_created_id", ["created_at", "id"], {
  where: '"archived_at" IS NULL',
})
@Index("idx_outgoing_documents_active_received_id", ["date_received", "id"], {
  where: '"archived_at" IS NULL',
})
@Index("idx_outgoing_documents_active_prepared_id", ["date_prepared", "id"], {
  where: '"archived_at" IS NULL',
})
@Index(
  "idx_outgoing_documents_active_status_created_id",
  ["status", "created_at", "id"],
  {
    where: '"archived_at" IS NULL',
  },
)
@Index("idx_outgoing_documents_active_subject_id", ["subject", "id"], {
  where: '"archived_at" IS NULL',
})
@Index("idx_outgoing_documents_archived_at_id", ["archived_at", "id"], {
  where: '"archived_at" IS NOT NULL',
})
@Index("idx_outgoing_documents_archived_by", ["archived_by_id"], {
  where: '"archived_by_id" IS NOT NULL',
})
export class OutgoingDocumentEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", unique: true, nullable: false })
  document_file_id!: string;

  @OneToOne(() => DocumentFileEntity, {
    onDelete: "CASCADE",
    onUpdate: "CASCADE",
  })
  @JoinColumn({ name: "document_file_id" })
  document_file!: DocumentFileEntity;

  @Column({
    type: "bigint",
    default: () => "nextval('outgoing_document_tracking_seq'::regclass)",
    nullable: false,
    unique: true,
  })
  tracking_sequence!: string;

  @Column({ type: "varchar", length: 500, nullable: false })
  subject!: string;

  @Column({ name: "to", type: "varchar", length: 255, nullable: false })
  to!: string;

  @Column({ type: "text", nullable: false })
  summary!: string;

  @Column({ type: "date", nullable: false })
  date_prepared!: string;

  @Column({ type: "date", nullable: true })
  date_received!: string | null;

  @Column({ type: "varchar", length: 255, nullable: true })
  received_by!: string | null;

  @Column({
    type: "enum",
    enum: OutgoingDocumentStatus,
    enumName: "outgoing_document_status",
    default: OutgoingDocumentStatus.FOR_RELEASE,
    nullable: false,
  })
  status!: OutgoingDocumentStatus;

  @CreateDateColumn({
    type: "timestamptz",
    default: () => "CURRENT_TIMESTAMP",
  })
  created_at!: Date;

  @Column({
    type: "timestamptz",
    nullable: true,
  })
  archived_at!: Date | null;

  @Column({
    type: "uuid",
    nullable: true,
  })
  archived_by_id!: string | null;

  @ManyToOne(() => UserEntity, {
    nullable: true,
    onDelete: "SET NULL",
    onUpdate: "CASCADE",
  })
  @JoinColumn({
    name: "archived_by_id",
    foreignKeyConstraintName: "fk_outgoing_documents_archived_by",
  })
  archived_by!: UserEntity | null;
}
