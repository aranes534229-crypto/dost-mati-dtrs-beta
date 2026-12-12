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
import { DeleteOutgoingDocumentCommand } from "../commands/delete-outgoing-document/delete-outgoing-document.command";
import { RestoreOutgoingDocumentCommand } from "../commands/restore-outgoing-document/restore-outgoing-document.command";
import { FindArchivedOutgoingDocumentsQueryDto } from "../dto/query/find-arhicved-outgoing-documents-query.dto";
import { FindArchivedOutgoingDocumentsQuery } from "../queries/find-archived-outgoing-documents/find-arhived-outgoing-documents.query";

@Controller("outgoing-archived")
export class ArchivedOutgoingDocumentController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get("archived")
  @Roles(Role.SuperAdmin, Role.Admin)
  findAllArchived(@Query() query: FindArchivedOutgoingDocumentsQueryDto) {
    return this.queryBus.execute(new FindArchivedOutgoingDocumentsQuery(query));
  }

  @Patch(":id/restore")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(Role.Admin, Role.SuperAdmin)
  async restore(@Param("id", ParseUUIDPipe) id: string): Promise<void> {
    await this.commandBus.execute(new RestoreOutgoingDocumentCommand(id));
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(Role.Admin, Role.SuperAdmin)
  async delete(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    await this.commandBus.execute(new DeleteOutgoingDocumentCommand(id, req.user.id));
  }
}
