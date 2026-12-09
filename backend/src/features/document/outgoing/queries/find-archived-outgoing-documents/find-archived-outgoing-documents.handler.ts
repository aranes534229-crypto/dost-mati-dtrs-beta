import { Injectable } from "@nestjs/common";
import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";

import { PaginatedResponse } from "../../../../../common/pagination/paginated-response";
import { ArchivedOutgoingDocumentResponseDto } from "../../dto/query/archived-outgoing-response.dto";
import { OutgoingDocumentEntity } from "../../entities/outgoing-document-entity";
import { InactiveOutgoingDocumentsRepository } from "../../repository/inactive-outgoing-documents.repository";
import { FindArchivedOutgoingDocumentsQuery } from "./find-arhived-outgoing-documents.query";

@Injectable()
@QueryHandler(FindArchivedOutgoingDocumentsQuery)
export class FindArchivedOutgoingDocumentsHandler
  implements IQueryHandler<FindArchivedOutgoingDocumentsQuery>
{
  constructor(
    private readonly inactiveOutgoingDocumentsRepository: InactiveOutgoingDocumentsRepository,
  ) {}

  async execute(
    query: FindArchivedOutgoingDocumentsQuery,
  ): Promise<PaginatedResponse<ArchivedOutgoingDocumentResponseDto>> {
    const { data, nextCursor } =
      await this.inactiveOutgoingDocumentsRepository.findAllArchivedWithRelation(
        query.filters,
      );

    return {
      data: data.map((document) => this.toDto(document)),
      nextCursor,
    };
  }

  private toDto(document: OutgoingDocumentEntity): ArchivedOutgoingDocumentResponseDto {
    const dto = new ArchivedOutgoingDocumentResponseDto();

    dto.id = document.id;
    dto.document_file_id = document.document_file_id;

    dto.file_name = document.document_file.file_name;
    dto.object_key = document.document_file.object_key;
    dto.code = document.document_file.code;

    dto.tracking_sequence = document.tracking_sequence;

    dto.subject = document.subject;
    dto.to = document.to;
    dto.summary = document.summary;

    dto.date_prepared = document.date_prepared;
    dto.date_received = document.date_received;
    dto.received_by = document.received_by;

    dto.status = document.status;

    dto.created_at = document.created_at;

    dto.uploader_id = document.document_file.uploader_id;
    dto.uploader_name = document.document_file.uploader?.full_name ?? null;
    dto.uploader_position = document.document_file.uploader?.position ?? null;

    dto.archived_at = document.archived_at!;
    dto.archived_by_id = document.archived_by_id;
    dto.archived_by_name = document.archived_by?.full_name ?? null;
    dto.archived_by_position = document.archived_by?.position ?? null;

    return dto;
  }
}
