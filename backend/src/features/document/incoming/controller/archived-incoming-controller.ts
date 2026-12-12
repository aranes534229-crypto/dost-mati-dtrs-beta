import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Req,
} from "@nestjs/common";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import type { AuthenticatedRequest } from "../../../../auth/authentication/types/authenticated-request";
import { Roles } from "../../../../auth/authorization/decorator/roles.decorator";
import { Role } from "../../../../auth/authorization/enum/roles.enum";
import { DeleteIncomingDocumentCommand } from "../command/delete-incoming-document/delete-incoming-document.command";
import { RestoreIncomingDocumentCommand } from "../command/restore-incoming-document/restore-incoming-document.command";
import { FindArchivedIncomingDocumentsQueryDto } from "../dto/find-archied-incoming-dcouments-query.dto";
import { FindArchivedIncomingDocumentsQuery } from "../query/find-archived-incoming-documents/find-archived-incoming-documents.query";

@Controller("incoming-archived")
export class ArchivedIncomingController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get("archived")
  @Roles(Role.SuperAdmin, Role.Admin)
  findAllArchived(@Query() query: FindArchivedIncomingDocumentsQueryDto) {
    return this.queryBus.execute(new FindArchivedIncomingDocumentsQuery(query));
  }

  @Patch(":id/restore")
  @HttpCode(HttpStatus.OK)
  @Roles(Role.Admin, Role.SuperAdmin)
  async restore(@Param("id", ParseUUIDPipe) id: string): Promise<{ message: string }> {
    await this.commandBus.execute(new RestoreIncomingDocumentCommand(id));

    return {
      message: "Incoming document restored successfully.",
    };
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(Role.Admin, Role.SuperAdmin)
  async delete(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    await this.commandBus.execute(new DeleteIncomingDocumentCommand(id, req.user.id));
  }
}
