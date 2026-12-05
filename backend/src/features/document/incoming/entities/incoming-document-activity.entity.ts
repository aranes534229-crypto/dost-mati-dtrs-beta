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
import { IncomingDocumentActivityType } from "../enums/incoming-document-activity-type.enum";
import type { IncomingDocumentActivityMetadata } from "../types/incoming-document-activity.type";

@Entity("incoming_document_activities")
@Index("idx_incoming_document_activities_document_created", [
  "incomingDocumentId",
  "createdAt",
  "id",
])
export class IncomingDocumentActivityEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({
    name: "incoming_document_id",
    type: "uuid",
  })
  incomingDocumentId: string;

  @Column({
    name: "actor_id",
    type: "uuid",
    nullable: true,
  })
  actorId: string | null;

  @ManyToOne(() => UserEntity, {
    nullable: true,
    onDelete: "SET NULL",
  })
  @JoinColumn({
    name: "actor_id",
    referencedColumnName: "id",
  })
  actor: UserEntity | null;

  @Column({
    name: "activity_type",
    type: "varchar",
    length: 50,
  })
  activityType: IncomingDocumentActivityType;

  @Column({
    type: "varchar",
    length: 500,
  })
  description: string;

  @Column({
    type: "jsonb",
    default: () => "'{}'::jsonb",
  })
  metadata: IncomingDocumentActivityMetadata;

  @CreateDateColumn({
    name: "created_at",
    type: "timestamptz",
    default: () => "CURRENT_TIMESTAMP",
  })
  createdAt: Date;
}
