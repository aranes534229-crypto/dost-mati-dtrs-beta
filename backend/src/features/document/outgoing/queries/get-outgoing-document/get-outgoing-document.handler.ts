import { NotFoundException } from "@nestjs/common";
import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { OutgoingDocumentReadRepository } from "../../repository/outgoing-documents.read.repository";
import { GetOutgoingDocumentQuery } from "./get-outgoing-document.query";

@QueryHandler(GetOutgoingDocumentQuery)
export class GetOutgoingDocumentHandler
  implements IQueryHandler<GetOutgoingDocumentQuery>
{
  constructor(private readonly readRepository: OutgoingDocumentReadRepository) {}

  async execute(query: GetOutgoingDocumentQuery) {
    const outgoingDocument = await this.readRepository.findById(query.id);

    if (!outgoingDocument) {
      throw new NotFoundException("Outgoing document not found");
    }

    const { tracking_sequence, document_file, ...document } = outgoingDocument;

    return {
      ...document,
      code: document_file?.code ?? null,
    };
  }
}
