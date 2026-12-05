import { Injectable, NotFoundException } from "@nestjs/common";
import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { PaginatedResponse } from "../../../../../common/pagination/paginated-response";
import { DocumentTrackingTokenService } from "../../../document-file/service/document-tracking-token.service";
import { IncomingDocumentStatusHistoryResponseDto } from "../../dto/find-incoming-document-status-response.dto";
import { IncomingDocumentTrackingStatusHistoryDto } from "../../dto/incoming-document-tracking-status-history.dto";
import { IncomingDocumentStatusHistoryEntity } from "../../entities/incoming-document-status-history-entity";
import { IncomingDocumentsReadRepository } from "../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentStatusRepository } from "../../repository/incoming-document-status-history.repository";
import { GetIncomingDocumentTrackingStatusHistoriesQuery } from "./get-incoming-document-tracking-status-history.query";

@Injectable()
@QueryHandler(GetIncomingDocumentTrackingStatusHistoriesQuery)
export class GetIncomingDocumentTrackingStatusHistoriesHandler
  implements IQueryHandler<GetIncomingDocumentTrackingStatusHistoriesQuery>
{
  constructor(
    private readonly trackingService: DocumentTrackingTokenService,
    private readonly incomingRepository: IncomingDocumentsReadRepository,
    private readonly statusHistoryRepository: IncomingDocumentStatusRepository,
  ) {}

  async execute(
    query: GetIncomingDocumentTrackingStatusHistoriesQuery,
  ): Promise<PaginatedResponse<IncomingDocumentTrackingStatusHistoryDto>> {
    const { token, filters } = query;

    // Validate tracking token.
    const trackingToken = await this.trackingService.findByRawToken(token);

    const incomingDocument = await this.incomingRepository.findByDocumentFileId(
      trackingToken.documentFileId,
    );

    if (!incomingDocument) {
      throw new NotFoundException("No incoming document found for this tracking link.");
    }

    // Fetch paginated status histories.

    const { data, nextCursor } = await this.statusHistoryRepository.findAllForTracking(
      incomingDocument.id,
      filters.limit,
      filters.cursor,
    );

    return {
      data: data.map((history) => this.toDto(history)),
      nextCursor,
    };
  }

  private toDto(
    history: IncomingDocumentStatusHistoryEntity,
  ): IncomingDocumentTrackingStatusHistoryDto {
    const dto = new IncomingDocumentStatusHistoryResponseDto();
    dto.id = history.id;
    dto.incoming_document_id = history.incoming_document_id;
    dto.status_from = history.status_from;
    dto.status_to = history.status_to;
    dto.remarks = history.remarks;
    dto.created_at = history.created_at;

    return dto;
  }
}
