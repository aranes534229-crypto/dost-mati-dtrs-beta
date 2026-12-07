import { NotFoundException } from "@nestjs/common";
import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { DocumentFileRepository } from "../../../document-file/repository/document-file.repository";
import { DocumentTrackingTokenService } from "../../../document-file/service/document-tracking-token.service";
import { ExtractedDocumentQueueStatus } from "../../../extracted-document-queue/entities/extracted-document-queue.entity";
import { ExtractedDocumentQueueRepository } from "../../../extracted-document-queue/repository/extracted-document-queue.repository";
import { InvalidationResponseRepository } from "../../../extracted-document-queue/repository/invalidation-response.repository";
import { IncomingDocumentTrackingResponse } from "../../dto/incoming-document-tracking-response.dto";
import { IncomingDocumentsReadRepository } from "../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentStatusRepository } from "../../repository/incoming-document-status-history.repository";
import { GetIncomingDocumentTrackingQuery } from "./get-incoming-document-tracking.query";

@QueryHandler(GetIncomingDocumentTrackingQuery)
export class GetIncomingDocumentTrackingHandler
  implements IQueryHandler<GetIncomingDocumentTrackingQuery>
{
  constructor(
    private readonly fileRepository: DocumentFileRepository,
    private readonly incommingRepository: IncomingDocumentsReadRepository,
    private readonly queueRepository: ExtractedDocumentQueueRepository,
    private readonly invaldationResponseRepository: InvalidationResponseRepository,
    private readonly statusHistoryRepository: IncomingDocumentStatusRepository,
    private readonly trackingService: DocumentTrackingTokenService,
  ) {}

  async execute(
    query: GetIncomingDocumentTrackingQuery,
  ): Promise<IncomingDocumentTrackingResponse> {
    const { token } = query;

    const trackingToken = await this.trackingService.findByRawToken(token);
    const documentFileId = trackingToken.documentFileId;

    // Fetch the three main records concurrently.
    const [documentFile, queue, incomingDocument] = await Promise.all([
      this.fileRepository.findById(documentFileId),
      this.queueRepository.findQueueByDocumentFileId(documentFileId),
      this.incommingRepository.findByDocumentFileId(documentFileId),
    ]);

    // Document file must exist.
    if (!documentFile) {
      throw new NotFoundException(
        "This document is no longer available for tracking. Please contact the Provincial Engineering Office for assistance.",
      );
    }

    const documentFileMetadata = {
      id: documentFile.id,
      file_name: documentFile.file_name,
    };

    // CASE 1: Receiver uploaded a document and is awaiting admin validation.
    if (queue?.status === ExtractedDocumentQueueStatus.PENDING) {
      return {
        status: "queue",
        document_file: documentFileMetadata,
        queue: {
          id: queue.id,
          status: queue.status,
          created_at: queue.created_at,
        },
      };
    }

    // CASE 2: Admin invalidated the extracted document.
    if (queue?.status === ExtractedDocumentQueueStatus.INVALIDATED) {
      const invalidationResponse = await this.invaldationResponseRepository.findByQueueId(
        queue.id,
      );

      return {
        status: "invalidated",
        document_file: documentFileMetadata,
        invalidation_response: invalidationResponse
          ? {
              response: invalidationResponse.response,
              created_at: invalidationResponse.created_at,
            }
          : null,
      };
    }

    // CASE 3: Approved receiver upload or direct admin upload.
    if (incomingDocument) {
      // Archived incoming documents are no longer publicly trackable.
      if (incomingDocument?.archived_at) {
        throw new NotFoundException(
          "This document has been archived and is no longer available for tracking. Please contact the Provincial Engineering Office for assistance.",
        );
      }

      const firstStatusHistory =
        await this.statusHistoryRepository.findFirstStatusHistory(incomingDocument.id);

      return {
        status: "incoming",

        // Tracking code is only exposed when an incoming document exists.
        document_file: {
          ...documentFileMetadata,
          code: documentFile.code,
        },

        incoming_document: {
          id: incomingDocument.id,
          subject: incomingDocument.subject,
          document_from: incomingDocument.document_from,
          recipient: incomingDocument.recipient,
          date_received: incomingDocument.date_received,
          status: incomingDocument.status,
          updated_at: incomingDocument.updated_at,
        },

        first_status_history: firstStatusHistory
          ? {
              status_from: firstStatusHistory.status_from,
              status_to: firstStatusHistory.status_to,
              remarks: firstStatusHistory.remarks,
              created_at: firstStatusHistory.created_at,
            }
          : null,
      };
    }

    throw new NotFoundException("No tracking record found for this document.");
  }
}
