import { Controller, Get, Query } from "@nestjs/common";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { Roles } from "../../../../auth/authorization/decorator/roles.decorator";
import { Role } from "../../../../auth/authorization/enum/roles.enum";
import { FindArchivedIncomingDocumentsQueryDto } from "../dto/find-archied-incoming-dcouments-query.dto";
import { FindArchivedIncomingDocumentsQuery } from "../query/find-archived-incoming-documents/find-archived-incoming-documents.query";

@Controller("incoming-archived")
export class ArchivedIncomingConntoler {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get("archived")
  @Roles(Role.SuperAdmin, Role.Admin)
  findAllArchived(@Query() query: FindArchivedIncomingDocumentsQueryDto) {
    return this.queryBus.execute(new FindArchivedIncomingDocumentsQuery(query));
  }
}
