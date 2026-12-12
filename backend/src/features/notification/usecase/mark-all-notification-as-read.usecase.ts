import { Injectable } from "@nestjs/common";
import { Role } from "../../../auth/authorization/enum/roles.enum";
import { NotificationRepository } from "../repository/notification.repository";
import { NotificationOnReadRepository } from "../repository/notification-on-read.repository";

export interface MarkAllNotificationsAsReadInput {
  userId: string;
  role: Role;
  divisionId: string | null;
}

@Injectable()
export class MarkAllNotificationsAsReadUseCase {
  constructor(
    private readonly notificationRepository: NotificationRepository,
    private readonly notificationOnReadRepository: NotificationOnReadRepository,
  ) {}

  async execute(input: MarkAllNotificationsAsReadInput): Promise<void> {
    const { userId, role, divisionId } = input;

    // Build the query containing only notifications
    // accessible to the authenticated user.
    const accessibleNotificationsQuery =
      this.notificationRepository.createAccessibleQuery({
        userId,
        role,
        divisionId,
      });

    if (!accessibleNotificationsQuery) {
      return;
    }

    // Bulk insert read records.
    await this.notificationOnReadRepository.markAllAsRead(
      userId,
      accessibleNotificationsQuery,
    );
  }
}
