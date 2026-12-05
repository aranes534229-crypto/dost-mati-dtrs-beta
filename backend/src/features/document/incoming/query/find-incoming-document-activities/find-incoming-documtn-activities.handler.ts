import { Injectable } from "@nestjs/common";
import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { PaginatedResponse } from "../../../../../common/pagination/paginated-response";
import { IncomingDocumentActivityResponseDto } from "../../dto/incoming-document-activity-response.dto";
import { IncomingDocumentActivityEntity } from "../../entities/incoming-document-activity.entity";
import { IncomingDocumentActivityRepository } from "../../repository/incoming-document-activity.repository";
import { FindIncomingDocumentActivitiesQuery } from "./find-incoming-documtn-activities.query";

@Injectable()
@QueryHandler(FindIncomingDocumentActivitiesQuery)
export class FindIncomingDocumentActivitiesHandler
  implements IQueryHandler<FindIncomingDocumentActivitiesQuery>
{
  constructor(private readonly activityRepository: IncomingDocumentActivityRepository) {}

  async execute(
    query: FindIncomingDocumentActivitiesQuery,
  ): Promise<PaginatedResponse<IncomingDocumentActivityResponseDto>> {
    const { data, nextCursor } =
      await this.activityRepository.findAllByIncomingDocumentId(
        query.incomingDocumentId,
        query.filters,
      );

    return {
      data: data.map((activity) => this.toDto(activity)),
      nextCursor,
    };
  }

  private toDto(
    activity: IncomingDocumentActivityEntity,
  ): IncomingDocumentActivityResponseDto {
    const dto = new IncomingDocumentActivityResponseDto();

    dto.id = activity.id;
    dto.incoming_document_id = activity.incomingDocumentId;

    dto.actor_id = activity.actorId;
    dto.actor_name = activity.actor?.full_name ?? null;

    dto.activity_type = activity.activityType;
    dto.description = activity.description;
    dto.metadata = activity.metadata;

    dto.created_at = activity.createdAt;

    return dto;
  }
}
