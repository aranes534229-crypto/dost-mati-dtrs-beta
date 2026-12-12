import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Req,
} from "@nestjs/common";
import type { AuthenticatedRequest } from "../../../auth/authentication/types/authenticated-request";
import { Roles } from "../../../auth/authorization/decorator/roles.decorator";
import { Role } from "../../../auth/authorization/enum/roles.enum";
import { FindNotificationsQueryDto } from "../dto/find-notification-query.dto";
import { NotificationService } from "../services/notification.service";
import { FindNotificationsUseCase } from "../usecase/find-notification-usecase";
import { MarkAllNotificationsAsReadUseCase } from "../usecase/mark-all-notification-as-read.usecase";
import { MarkNotificationAsReadUseCase } from "../usecase/mark-notification-as-read.usecase";

type NewType = AuthenticatedRequest;

@Controller("notifications")
export class NotificationController {
  constructor(
    private readonly findNotificationsUseCase: FindNotificationsUseCase,
    private readonly markAsReadUsecase: MarkNotificationAsReadUseCase,
    private readonly markAllAsReadUsecase: MarkAllNotificationsAsReadUseCase,
    private readonly notificationService: NotificationService,
  ) {}

  @Get()
  @Roles(Role.SuperAdmin, Role.Admin, Role.ReceiverOfficer, Role.Division)
  findAll(@Query() query: FindNotificationsQueryDto, @Req() req: NewType) {
    return this.findNotificationsUseCase.execute(query, req.user);
  }

  @Get("has-unread")
  async hasUnreadNotifications(@Req() request: AuthenticatedRequest): Promise<boolean> {
    const { id, role_id, division_id } = request.user;

    return this.notificationService.hasUnreadNotifications({
      userId: id,
      role: role_id,
      divisionId: division_id ?? null,
    });
  }

  @Patch(":id/read")
  @HttpCode(HttpStatus.NO_CONTENT)
  async markAsRead(
    @Param("id", ParseUUIDPipe) notificationId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    const { id, role_id, division_id } = req.user;

    await this.markAsReadUsecase.execute({
      notificationId,
      userId: id,
      role: role_id,
      divisionId: division_id ?? null,
    });
  }

  @Patch("read-all")
  @HttpCode(HttpStatus.NO_CONTENT)
  async markAllAsRead(@Req() req: AuthenticatedRequest): Promise<void> {
    const { id, role_id, division_id } = req.user;

    await this.markAllAsReadUsecase.execute({
      userId: id,
      role: role_id,
      divisionId: division_id ?? null,
    });
  }
}
