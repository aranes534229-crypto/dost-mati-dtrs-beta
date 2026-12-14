import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import { FileDeletionJobService } from "../../../../storage/file-deletion/file-deletion.service";
import { buildDocumentKey } from "../../../../storage/s3/buildDocumentKey";
import { S3Service } from "../../../../storage/s3/s3.service";
import {
  NotificationAudience,
  NotificationType,
} from "../../../notification/enum/notification.enum";
import { AdminNotificationService } from "../../../notification/services/admin-notification.service";
import { NotificationRealtimePublisher } from "../../../notification-realtime/services/notification-realtime-publisher.service";
import { DocumentFileService } from "../../document-file/service/document-file.service";
import { DocumentTrackingTokenService } from "../../document-file/service/document-tracking-token.service";
import { ExtractionService } from "../../extraction/extraction.service";
import { resolveExtraction } from "../domain/resolve-extraction";
import { CreateExtractedDocumentDto } from "../dto/create-extracted-document-dto";
import { ExtractedDocumentQueueStatus } from "../entities/extracted-document-queue.entity";
import { Decision } from "../extration-queue.constant";
import { ExtractedDocumentQueueService } from "../service/extracted-document-queue.service";
import { ExtractedChunk, ExtractedDocumentField } from "../types/extracted-types";

export type QueueCreationResponse = {
  decision: Decision;
  fields: ExtractedDocumentField[];
  trackingToken: string;
};

@Injectable()
export class CreateExtractedDocumentQueueUseCase {
  constructor(
    private readonly dataSource: DataSource,
    private readonly extractionService: ExtractionService,
    private readonly documentFileService: DocumentFileService,
    private readonly extractedDocumentQueueService: ExtractedDocumentQueueService,
    private readonly documentTrackingTokenService: DocumentTrackingTokenService,
    private readonly s3Service: S3Service,
    private readonly fileDeletion: FileDeletionJobService,
    private readonly adminNotification: AdminNotificationService,
    private readonly realtimePublisher: NotificationRealtimePublisher,
  ) {}

  async execute(
    file: Express.Multer.File,
    dto: CreateExtractedDocumentDto,
    user_id: string,
  ): Promise<QueueCreationResponse> {
    /*
     * Dedupe chunks once up front (keep first occurrence per chunkId) so the
     * same array reaches the LLM, the resolution logic, and the stored entity.
     * The ExtractionService also dedupes internally, but the use-case needs the
     * deduped list for resolveExtraction and for storing in extracted_chunks.
     *
     * NOTE: The server does NOT re-extract text from the PDF — it trusts the
     * client-supplied chunk text and sourceConfidence. This is acceptable while
     * ACCEPT is only a hint and final approval is human-reviewed (status PENDING).
     * If auto-approval on ACCEPT is ever added, re-extract the PDF text server-side.
     */
    const chunks = this.dedupeChunks(dto.chunks);

    const extracted = await this.extractionService.extract({
      documentType: "incoming",
      chunks: chunks.map(({ page, bbox, ...textOnly }) => textOnly),
    });

    const resolved = resolveExtraction(extracted.fields, chunks);

    const objectKey = buildDocumentKey("incoming");
    // Safety net, committed on its own connection BEFORE the upload.
    // If the process dies or the transaction rolls back, this job deletes the orphan.
    const cleanupJobId = await this.fileDeletion.protectUpload(objectKey);

    try {
      await this.s3Service.upload(objectKey, file.buffer, file.mimetype);

      const result = await this.dataSource.transaction(async (manager) => {
        const documentFile = await this.documentFileService.create(
          {
            file_name: file.originalname,
            object_key: objectKey,
            uploader_id: user_id,
          },
          manager,
        );

        const queue = await this.extractedDocumentQueueService.create(
          {
            document_file_id: documentFile.id,
            extracted_data: extracted.fields,
            decision: resolved.decision,
            status: ExtractedDocumentQueueStatus.PENDING,
            extracted_chunks: chunks,
          },
          manager,
        );

        const trackingToken = await this.documentTrackingTokenService.create(
          documentFile.id,
          manager,
        );

        const subject =
          extracted.fields.find((item) => item.field === "subject")?.value ?? null;

        const notification = await this.adminNotification.notifyQueueDocumentCreated(
          { queueDocumentId: queue.id, subject, actorId: user_id },
          manager,
        );

        await this.fileDeletion.confirmUpload(manager, cleanupJobId);

        return {
          data: { ...resolved, trackingToken },
          notificationId: notification.id,
        };
      });

      this.realtimePublisher.publishCreated({
        id: result.notificationId,
        type: NotificationType.QUEUE_DOCUMENT_CREATED,
        audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
        receiverId: null,
        divisionId: null,
        actorId: user_id,
      });

      return result.data;
    } catch (error) {
      await this.fileDeletion.cleanupFailedUpload(objectKey, cleanupJobId, error);
      throw error;
    }
  }

  /** Dedupe chunks by chunkId, keeping the first occurrence's data. */
  private dedupeChunks(chunks: ExtractedChunk[]): ExtractedChunk[] {
    const seen = new Set<string>();

    const deduped: ExtractedChunk[] = [];

    for (const chunk of chunks) {
      if (seen.has(chunk.chunkId)) {
        continue;
      }

      seen.add(chunk.chunkId);
      deduped.push(chunk);
    }

    return deduped;
  }
}
