import {
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from "typeorm";

import { UserEntity } from "../../user/entities/user.entity";
import { NotificationEntity } from "./notification.entity";

@Entity("notification_on_read")
@Index("idx_notification_on_read_user", ["readerId", "notificationId"])
export class NotificationOnReadEntity {
  @PrimaryColumn({
    name: "notification_id",
    type: "uuid",
  })
  notificationId: string;

  @PrimaryColumn({
    name: "reader_id",
    type: "uuid",
  })
  readerId: string;

  @CreateDateColumn({
    name: "read_at",
    type: "timestamptz",
  })
  readAt: Date;

  @ManyToOne(() => NotificationEntity, {
    onDelete: "CASCADE",
  })
  @JoinColumn({
    name: "notification_id",
  })
  notification: NotificationEntity;

  @ManyToOne(() => UserEntity, {
    onDelete: "CASCADE",
  })
  @JoinColumn({
    name: "reader_id",
  })
  reader: UserEntity;
}
