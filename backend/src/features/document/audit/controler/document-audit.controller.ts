import { Controller, Get, Query } from "@nestjs/common";
import { Roles } from "../../../../auth/authorization/decorator/roles.decorator";
import { Role } from "../../../../auth/authorization/enum/roles.enum";
import { PaginatedResponse } from "../../../../common/pagination/paginated-response";
import { DocumentAuditResponseDto } from "../enun/document-audit-response.dto";
import { FindDocumentAuditsQueryDto } from "../enun/find-document-audits-query.enum";
import { FindDocumentAuditsUseCase } from "../usecase/find-document-audits.usecase";

@Controller("document-audits")
export class DocumentAuditController {
  constructor(private readonly findDocumentAuditsUseCase: FindDocumentAuditsUseCase) {}

  @Get()
  @Roles(Role.Admin, Role.SuperAdmin)
  async findAll(
    @Query() filters: FindDocumentAuditsQueryDto,
  ): Promise<PaginatedResponse<DocumentAuditResponseDto>> {
    return this.findDocumentAuditsUseCase.execute(filters);
  }
}
