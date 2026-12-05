import { Injectable } from "@nestjs/common";
import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { PaginatedResponse } from "../../../../../common/pagination/paginated-response";
import { ArchivedIncomingDocumentResponseDto } from "../../dto/archived-incoming-response.dto";
import { IncomingDocumentEntity } from "../../entities/incoming-document-entity";
import { InactiveIncomingDocumentsReadRepository } from "../../repository/incoming-document-repository/inactive/inactive-incoming-document.read.repository";
import { FindArchivedIncomingDocumentsQuery } from "./find-archived-incoming-documents.query";

@Injectable()
@QueryHandler(FindArchivedIncomingDocumentsQuery)
export class FindArchivedIncomingDocumentsHandler
  implements IQueryHandler<FindArchivedIncomingDocumentsQuery>
{
  constructor(
    private readonly inactiveIncomingReadRepository: InactiveIncomingDocumentsReadRepository,
  ) {}

  async execute(
    query: FindArchivedIncomingDocumentsQuery,
  ): Promise<PaginatedResponse<ArchivedIncomingDocumentResponseDto>> {
    const { data, nextCursor } =
      await this.inactiveIncomingReadRepository.findAllArchivedWithRelation(
        query.filters,
      );

    return {
      data: data.map((document) => this.toDto(document)),
      nextCursor,
    };
  }

  private toDto(document: IncomingDocumentEntity): ArchivedIncomingDocumentResponseDto {
    const dto = new ArchivedIncomingDocumentResponseDto();

    dto.id = document.id;
    dto.document_file_id = document.document_file_id;

    dto.file_name = document.document_file.file_name;
    dto.object_key = document.document_file.object_key;
    dto.code = document.document_file.code;

    dto.tracking_sequence = document.tracking_sequence;

    dto.subject = document.subject;
    dto.document_from = document.document_from;
    dto.recipient = document.recipient;
    dto.date_received = document.date_received;

    dto.status = document.status;
    dto.summary = document.summary;

    dto.created_at = document.created_at;
    dto.updated_at = document.updated_at;

    dto.uploader_id = document.document_file.uploader_id;
    dto.uploader_name = document.document_file.uploader?.full_name ?? null;

    dto.archived_at = document.archived_at!;
    dto.archived_by_id = document.archived_by_id;
    dto.archived_by_name = document.archived_by?.full_name ?? null;
    dto.archived_by_position = document.archived_by?.position ?? null;

    return dto;
  }
}
