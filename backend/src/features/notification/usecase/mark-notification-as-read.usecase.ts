import { Injectable, NotFoundException } from "@nestjs/common";
import { Role } from "../../../auth/authorization/enum/roles.enum";
import { NotificationRepository } from "../repository/notification.repository";
import { NotificationOnReadRepository } from "../repository/notification-on-read.repository";

export interface MarkNotificationAsReadInput {
  notificationId: string;
  userId: string;
  role: Role;
  divisionId: string | null;
}

@Injectable()
export class MarkNotificationAsReadUseCase {
  constructor(
    private readonly notificationRepository: NotificationRepository,
    private readonly notificationOnReadRepository: NotificationOnReadRepository,
  ) {}

  async execute(input: MarkNotificationAsReadInput): Promise<void> {
    const { notificationId, userId, role, divisionId } = input;

    // Verify that the notification is accessible to the user.
    const notification = await this.notificationRepository.findAccessibleById(
      notificationId,
      {
        userId,
        role,
        divisionId,
      },
    );

    if (!notification) {
      throw new NotFoundException("Notification not found.");
    }

    const existingRead =
      await this.notificationOnReadRepository.findByNotificationAndReader(
        notificationId,
        userId,
      );

    if (existingRead) {
      return;
    }

    // Create the read record.
    await this.notificationOnReadRepository.create(notificationId, userId);
  }
}
