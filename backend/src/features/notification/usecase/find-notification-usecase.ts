import { ForbiddenException, Injectable } from "@nestjs/common";
import { AuthenticatedUser } from "../../../auth/authentication/types/authenticated-user";
import { Role } from "../../../auth/authorization/enum/roles.enum";
import { PaginatedResponse } from "../../../common/pagination/paginated-response";
import { NOTIFICATION_FILTER_PERMISSIONS } from "../constants/notification-filter-permissions";
import { FindNotificationsQueryDto } from "../dto/find-notification-query.dto";
import { NotificationResponseDto } from "../dto/notification-response.dto";
import { NotificationEntity } from "../entities/notification.entity";
import { NotificationAudience } from "../enum/notification.enum";
import { NotificationRepository } from "../repository/notification.repository";
import { NotificationFetchScope } from "../types/notification-fetcher.type";

@Injectable()
export class FindNotificationsUseCase {
  constructor(private readonly notificationRepository: NotificationRepository) {}

  async execute(
    query: FindNotificationsQueryDto,
    user: AuthenticatedUser,
  ): Promise<PaginatedResponse<NotificationResponseDto>> {
    this.validateNotificationType(query.type, user.role_id);

    const scope = this.getFetchScope(user);

    const { data, nextCursor } = await this.notificationRepository.findAll(query, scope);

    return {
      data: data.map((notification) => this.toDto(notification)),
      nextCursor,
    };
  }

  private validateNotificationType(
    type: FindNotificationsQueryDto["type"],
    role: Role,
  ): void {
    // No type filter means fetch all notifications within the user's scope.
    if (!type) {
      return;
    }

    const allowedTypes = NOTIFICATION_FILTER_PERMISSIONS[role];

    if (!allowedTypes?.includes(type)) {
      throw new ForbiddenException(
        "You are not allowed to filter notifications by this type.",
      );
    }
  }

  private getFetchScope(user: AuthenticatedUser): NotificationFetchScope {
    const audiences: NotificationFetchScope["audiences"] = [];

    switch (user.role_id) {
      case Role.SuperAdmin:
        audiences.push({
          audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
        });
        break;

      case Role.Admin:
        // Personal notifications for Admin (e.g. access-control events).
        audiences.push({
          audience: NotificationAudience.USER,
          receiverId: user.id,
        });

        // Notifications shared with Admin and SuperAdmin.
        audiences.push({
          audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
        });
        break;

      case Role.ReceiverOfficer:
        // Receiver officers receive their personal notifications.
        audiences.push({
          audience: NotificationAudience.USER,
          receiverId: user.id,
        });
        break;

      case Role.Division:
        if (!user.division_id) {
          throw new ForbiddenException("Your account is not associated with a division.");
        }

        audiences.push({
          audience: NotificationAudience.DIVISION,
          divisionId: user.division_id,
        });
        break;

      default:
        throw new ForbiddenException("You are not allowed to access notifications.");
    }

    return {
      userId: user.id,
      audiences,
    };
  }

  private toDto(notification: NotificationEntity): NotificationResponseDto {
    const dto = new NotificationResponseDto();

    const readRecord = notification.reads?.[0] ?? null;

    dto.id = notification.id;
    dto.type = notification.type;
    dto.audience = notification.audience;
    dto.title = notification.title;
    dto.message = notification.message;
    dto.metadata = notification.metadata;
    dto.actorId = notification.actorId;

    dto.isRead = !!readRecord;
    dto.readAt = readRecord?.readAt ?? null;

    dto.createdAt = notification.createdAt;

    return dto;
  }
}
