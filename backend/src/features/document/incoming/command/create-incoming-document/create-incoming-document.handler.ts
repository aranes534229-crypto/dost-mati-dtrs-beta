import { ConflictException, Injectable, Logger } from "@nestjs/common";
import { CommandHandler, EventBus, ICommandHandler } from "@nestjs/cqrs";
import { DataSource } from "typeorm";
import { FileDeletionJobService } from "../../../../../storage/file-deletion/file-deletion.service";
import { buildDocumentKey } from "../../../../../storage/s3/buildDocumentKey";
import { S3Service } from "../../../../../storage/s3/s3.service";
import { capitalizeWords } from "../../../../../util/capitalizer";
import { AdminNotificationService } from "../../../../notification/services/admin-notification.service";
import { NotificationRealtimePublisher } from "../../../../notification-realtime/services/notification-realtime-publisher.service";
import { DocumentAuditDirection } from "../../../audit/entity/document-audit.entity";
import { DocumentAuditService } from "../../../audit/service/document-audit.service";
import { DocumentFileService } from "../../../document-file/service/document-file.service";
import { DocumentTrackingTokenService } from "../../../document-file/service/document-tracking-token.service";
import { generateDocumentCode } from "../../../utils/document-code.util";
import { IncomingDocumentsReadRepository } from "../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { AssignmentCounterService } from "../../services/assignment-counter.service";
import { CreateIncomingDocumentCommand } from "./create-incoming-document.command";

@CommandHandler(CreateIncomingDocumentCommand)
@Injectable()
export class CreateIncomingDocumentHandler
  implements ICommandHandler<CreateIncomingDocumentCommand>
{
  constructor(
    private readonly incomingWriteRepository: IncomingDocumentsWriteRepository,
    private readonly incomingReadRepository: IncomingDocumentsReadRepository,
    private readonly documentFileService: DocumentFileService,
    private readonly assignmentCounterService: AssignmentCounterService,
    private readonly trackingService: DocumentTrackingTokenService,
    private readonly documentAuditService: DocumentAuditService,

    private readonly fileDeletion: FileDeletionJobService,
    private readonly eventBus: EventBus,
    private readonly s3Service: S3Service,
    private readonly dataSource: DataSource,
    private readonly adminNotification: AdminNotificationService,

    private readonly notificationRealtimePublisher: NotificationRealtimePublisher,
  ) {}

  async execute(command: CreateIncomingDocumentCommand) {
    const { dto, file, uploaderId } = command;

    const objectKey = buildDocumentKey("incoming");
    let uploadCompleted = false;

    // Safety net, committed on its own connection BEFORE the upload.
    // If the process dies or the transaction rolls back, this job deletes the orphan.
    const cleanupJobId = await this.fileDeletion.protectUpload(objectKey);

    try {
      const res = await this.dataSource.transaction(async (manager) => {
        await this.incomingWriteRepository.acquireLock(
          manager,
          capitalizeWords(dto.subject),
          capitalizeWords(dto.document_from),
        );

        const duplicateResult = await this.incomingReadRepository.checkDuplicates(
          manager,
          {
            subject: dto.subject,
            documentFrom: dto.document_from,
            force: dto.force,
          },
        );

        if (duplicateResult.type === "conflict")
          throw new ConflictException({
            code: "INCOMING_DOCUMENT_DUPLICATE_CONFLICT",
            message:
              "An incoming document with the same subject and document source already exists.",
            conflicts: duplicateResult.conflicts,
          });

        await this.s3Service.upload(objectKey, file.buffer, file.mimetype);

        uploadCompleted = true;

        const documentFile = await this.documentFileService.create(
          {
            file_name: file.originalname,
            object_key: objectKey,
            uploader_id: uploaderId,
          },
          manager,
        );

        const savedDocument = await this.incomingWriteRepository.create(
          {
            document_file_id: documentFile.id,
            subject: capitalizeWords(dto.subject),
            document_from: capitalizeWords(dto.document_from),
            recipient: capitalizeWords(dto.recipient),
            date_received: dto.date_received,
            summary: dto.summary,
          },
          manager,
        );

        const code = generateDocumentCode("incoming", savedDocument.tracking_sequence);
        await this.documentFileService.updateCode(documentFile.id, code, manager);

        // create new counter matrix
        await this.assignmentCounterService.createIncomingDocumentCount(
          savedDocument.id,
          manager,
        );

        await this.documentAuditService.recordCreated(
          {
            document_id: savedDocument.id,
            subject: savedDocument.subject,
            tracking_code: code,
            actor_id: uploaderId,
            direction: DocumentAuditDirection.INCOMING,
          },
          manager,
        );

        const trackingToken = await this.trackingService.create(documentFile.id, manager);

        const notification = await this.adminNotification.notifyIncomingCreated(
          {
            documentId: savedDocument.id,
            documentCode: code,
            subject: savedDocument.subject,
            actorId: uploaderId,
          },
          manager,
        );

        // The file is now referenced by committed rows: cancel the safety net
        // in the same transaction, so both commit (or roll back) together.
        await this.fileDeletion.confirmUpload(manager, cleanupJobId);

        return {
          response: {
            id: savedDocument.id,
            documentFileId: documentFile.id,
            code,
            trackingToken,
          },
          notification,
        };
      });

      if (res.notification) {
        this.notificationRealtimePublisher.publishCreated(res.notification);
      }

      return res.response;
    } catch (error) {
      await this.fileDeletion.cleanupFailedUpload(
        objectKey,
        cleanupJobId,
        uploadCompleted,
      );
      throw error;
    }
  }
}
