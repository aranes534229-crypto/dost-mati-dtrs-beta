import { Injectable } from "@nestjs/common";
import { PaginatedResponse } from "../../../../common/pagination/paginated-response";
import { DocumentAuditEntity } from "../entity/document-audit.entity";
import { DocumentAuditResponseDto } from "../enun/document-audit-response.dto";
import { FindDocumentAuditsQueryDto } from "../enun/find-document-audits-query.enum";
import { DocumentAuditRepository } from "../repository/document-audit.repository";

@Injectable()
export class FindDocumentAuditsUseCase {
  constructor(private readonly documentAuditRepository: DocumentAuditRepository) {}

  async execute(
    filters: FindDocumentAuditsQueryDto,
  ): Promise<PaginatedResponse<DocumentAuditResponseDto>> {
    const { data, nextCursor } = await this.documentAuditRepository.findAll(filters);

    return {
      data: data.map((audit) => this.toDto(audit)),
      nextCursor,
    };
  }

  private toDto(audit: DocumentAuditEntity): DocumentAuditResponseDto {
    const dto = new DocumentAuditResponseDto();

    dto.id = audit.id;
    dto.document_id = audit.document_id;
    dto.tracking_code = audit.tracking_code;
    dto.direction = audit.direction;
    dto.subject = audit.subject;
    dto.event = audit.event;
    dto.actor_id = audit.actor_id;
    dto.created_at = audit.created_at;

    dto.actor = audit.actor
      ? {
          full_name: audit.actor.full_name,
          role: audit.actor.role.name,
          position: audit.actor.position,
        }
      : null;

    return dto;
  }
}
