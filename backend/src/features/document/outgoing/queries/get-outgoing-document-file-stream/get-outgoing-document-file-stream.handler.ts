import { Readable } from "node:stream";
import { NotFoundException } from "@nestjs/common";
import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { FileStreamResponse } from "../../../../../common/file-stream/document-file-stream.type";
import { S3Service } from "../../../../../storage/s3/s3.service";
import { OutgoingDocumentReadRepository } from "../../repository/outgoing-documents.read.repository";
import { GetOutgoingDocumentFileStreamQuery } from "./get-outgoing-document-file-stream.query";

@QueryHandler(GetOutgoingDocumentFileStreamQuery)
export class GetOutgoingDocumentFileStreamHandler
  implements IQueryHandler<GetOutgoingDocumentFileStreamQuery, FileStreamResponse>
{
  constructor(
    private readonly outgoingReadRepository: OutgoingDocumentReadRepository,
    private readonly s3Service: S3Service,
  ) {}

  async execute(query: GetOutgoingDocumentFileStreamQuery): Promise<FileStreamResponse> {
    const outgoing = await this.outgoingReadRepository.findByIdWithFile(query.id);

    if (!outgoing) {
      throw new NotFoundException("Cannot find data");
    }

    if (!outgoing.document_file) {
      throw new NotFoundException("Cannot find file");
    }

    const documentFile = outgoing.document_file;

    const object = await this.s3Service.get(documentFile.object_key);

    if (!(object.Body instanceof Readable)) {
      throw new Error("The stored document could not be read as a stream.");
    }

    return {
      stream: object.Body,
      filename: documentFile.file_name,
    };
  }
}
