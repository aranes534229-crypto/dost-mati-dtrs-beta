import { Controller, Get, Param, ParseUUIDPipe, Query } from "@nestjs/common";
import { QueryBus } from "@nestjs/cqrs";
import { Roles } from "../../../../auth/authorization/decorator/roles.decorator";
import { Role } from "../../../../auth/authorization/enum/roles.enum";
import { FindIncomingDocumentActivitiesQueryDto } from "../dto/find-incoming-document-activities-query.dto";
import { FindIncomingDocumentActivitiesQuery } from "../query/find-incoming-document-activities/find-incoming-documtn-activities.query";

@Controller("incoming-documents")
export class IncomingDocumentActivityController {
  constructor(private readonly queryBus: QueryBus) {}

  @Get(":incomingDocumentId/activities")
  @Roles(Role.SuperAdmin, Role.Admin, Role.Division)
  findActivities(
    @Param("incomingDocumentId", ParseUUIDPipe) incomingDocumentId: string,
    @Query() query: FindIncomingDocumentActivitiesQueryDto,
  ) {
    return this.queryBus.execute(
      new FindIncomingDocumentActivitiesQuery(incomingDocumentId, query),
    );
  }
}
