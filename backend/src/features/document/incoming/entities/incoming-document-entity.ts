import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { UserEntity } from "../../../user/entities/user.entity";
import { DocumentFileEntity } from "../../document-file/entities/document-file.entity";
import { IncomingDocumentAssignmentEntity } from "./incoming-document-assignment.entity";
import { IncomingDocumentAssignmentCountEntity } from "./incoming-document-assignment-count.entity";
import { IncomingDocumentRoutingEntity } from "./incoming-document-routing.entity";
import { IncomingDocumentStatusHistoryEntity } from "./incoming-document-status-history-entity";

export enum IncomingDocumentStatus {
  PENDING = "pending",
  ONGOING = "ongoing",
  COMPLETE = "complete",
}

@Entity("incoming_documents")
export class IncomingDocumentEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({
    type: "uuid",
    unique: true,
    nullable: false,
  })
  document_file_id!: string;

  @OneToOne(() => DocumentFileEntity, {
    nullable: false,
    onDelete: "CASCADE",
    onUpdate: "CASCADE",
  })
  @JoinColumn({
    name: "document_file_id",
    foreignKeyConstraintName: "fk_incoming_documents_document_file",
  })
  document_file!: DocumentFileEntity;

  @Column({
    type: "bigint",
    default: () => "nextval('incoming_document_tracking_seq'::regclass)",
    nullable: false,
    unique: true,
  })
  tracking_sequence!: string;

  @Column({
    type: "text",
    nullable: false,
  })
  subject!: string;

  @Column({
    type: "text",
    nullable: false,
  })
  document_from!: string;

  @Column({
    type: "text",
    name: "to",
    nullable: false,
  })
  recipient!: string;

  @Column({
    type: "date",
    nullable: false,
  })
  date_received!: string;

  @Column({
    type: "enum",
    enum: IncomingDocumentStatus,
    enumName: "incoming_document_status",
    default: IncomingDocumentStatus.PENDING,
    nullable: false,
  })
  status!: IncomingDocumentStatus;

  @Column({
    type: "text",
    nullable: false,
  })
  summary!: string;

  @UpdateDateColumn({
    type: "timestamptz",
    default: () => "now()",
    nullable: false,
  })
  updated_at!: Date;

  @OneToMany(
    () => IncomingDocumentStatusHistoryEntity,
    (history) => history.incoming_document,
  )
  status_histories!: IncomingDocumentStatusHistoryEntity[];

  @OneToMany(
    () => IncomingDocumentRoutingEntity,
    (routing) => routing.incoming_document,
  )
  routings!: IncomingDocumentRoutingEntity[];

  @OneToMany(
    () => IncomingDocumentAssignmentEntity,
    (assignment) => assignment.incoming_document,
  )
  assignments!: IncomingDocumentAssignmentEntity[];

  @CreateDateColumn({
    type: "timestamptz",
    default: () => "CURRENT_TIMESTAMP",
  })
  created_at!: Date;

  @OneToOne(
    () => IncomingDocumentAssignmentCountEntity,
    (counter) => counter.incoming_document,
  )
  assignment_counts!: IncomingDocumentAssignmentCountEntity;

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
    foreignKeyConstraintName: "fk_incoming_documents_archived_by",
  })
  archived_by!: UserEntity | null;
}
