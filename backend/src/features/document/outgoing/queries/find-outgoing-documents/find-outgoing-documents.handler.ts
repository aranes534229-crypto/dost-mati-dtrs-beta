import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { PaginatedResponse } from "../../../../../common/pagination/paginated-response";
import { OutgoingDocumentResponseDto } from "../../dto/outgoing-document-response.dto";
import { OutgoingDocumentEntity } from "../../entities/outgoing-document-entity";
import { OutgoingDocumentReadRepository } from "../../repository/outgoing-documents.read.repository";
import { FindOutgoingDocumentsQuery } from "./find-outgoing-documents.query";

@QueryHandler(FindOutgoingDocumentsQuery)
export class FindOutgoingDocumentsHandler
  implements IQueryHandler<FindOutgoingDocumentsQuery>
{
  constructor(private readonly repository: OutgoingDocumentReadRepository) {}

  async execute(
    query: FindOutgoingDocumentsQuery,
  ): Promise<PaginatedResponse<OutgoingDocumentResponseDto>> {
    const { data, nextCursor } = await this.repository.findAllWithRelation(query.filters);

    return {
      data: data.map((document) => this.toDto(document)),
      nextCursor,
    };
  }

  private toDto(document: OutgoingDocumentEntity): OutgoingDocumentResponseDto {
    const dto = new OutgoingDocumentResponseDto();

    dto.id = document.id;
    dto.document_file_id = document.document_file_id;
    dto.file_name = document.document_file.file_name;
    dto.object_key = document.document_file.object_key;
    dto.code = document.document_file.code;
    dto.tracking_sequence = document.tracking_sequence;
    dto.subject = document.subject;
    dto.to = document.to;
    dto.summary = document.summary;
    dto.status = document.status;
    dto.date_prepared = document.date_prepared;
    dto.created_at = document.created_at;
    dto.uploader_id = document.document_file.uploader_id;
    dto.uploader_name = document.document_file.uploader?.full_name ?? null;

    return dto;
  }
}
