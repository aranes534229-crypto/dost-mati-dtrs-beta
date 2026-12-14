import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from "typeorm";
import { DivisionEntity } from "../../user/entities/division.entity";
import { UserEntity } from "../../user/entities/user.entity";
import { NotificationAudience, NotificationType } from "../enum/notification.enum";
import { NotificationOnReadEntity } from "./notification-on-read.entity";

@Entity("notifications")
@Check(
  "chk_notification_audience_target",
  `(
    (
      audience = 'user'
      AND receiver_id IS NOT NULL
      AND division_id IS NULL
    )
    OR
    (
      audience = 'division'
      AND receiver_id IS NULL
      AND division_id IS NOT NULL
    )
    OR
    (
      audience IN (
        'admin_and_super_admin'
      )
      AND receiver_id IS NULL
      AND division_id IS NULL
    )
  )`,
)
@Index("idx_notifications_audience_created", ["audience", "createdAt", "id"])
@Index("idx_notifications_receiver_created", ["receiverId", "createdAt", "id"])
@Index("idx_notifications_division_created", ["divisionId", "createdAt", "id"])
@Index("idx_notifications_created_id", ["createdAt", "id"])
export class NotificationEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({
    type: "enum",
    enum: NotificationType,
  })
  type: NotificationType;

  @Column({
    type: "enum",
    enum: NotificationAudience,
  })
  audience: NotificationAudience;

  @Column({
    type: "varchar",
    length: 255,
  })
  title: string;

  @Column({
    type: "text",
  })
  message: string;

  @Column({
    type: "jsonb",
    nullable: true,
  })
  metadata: Record<string, unknown> | null;

  @Column({
    name: "receiver_id",
    type: "uuid",
    nullable: true,
  })
  receiverId: string | null;

  @Column({
    name: "division_id",
    type: "uuid",
    nullable: true,
  })
  divisionId: string | null;

  @Column({
    name: "actor_id",
    type: "uuid",
    nullable: true,
  })
  actorId: string | null;

  @CreateDateColumn({
    name: "created_at",
    type: "timestamptz",
  })
  createdAt: Date;

  // Specific user recipient
  @ManyToOne(() => UserEntity, {
    nullable: true,
    onDelete: "CASCADE",
  })
  @JoinColumn({
    name: "receiver_id",
  })
  receiver: UserEntity | null;

  // Division recipient
  @ManyToOne(() => DivisionEntity, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn({
    name: "division_id",
  })
  division: DivisionEntity | null;

  // User who triggered the notification
  @ManyToOne(() => UserEntity, {
    nullable: true,
    onDelete: "SET NULL",
  })
  @JoinColumn({
    name: "actor_id",
  })
  actor: UserEntity | null;

  @OneToMany(
    () => NotificationOnReadEntity,
    (notificationRead) => notificationRead.notification,
  )
  reads: NotificationOnReadEntity[];
}
