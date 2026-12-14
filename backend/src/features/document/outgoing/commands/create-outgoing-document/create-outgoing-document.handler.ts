import { ConflictException, Injectable, Logger } from "@nestjs/common";
import { CommandHandler, EventBus, ICommandHandler } from "@nestjs/cqrs";
import { DataSource } from "typeorm";
import { FileDeletionJobService } from "../../../../../storage/file-deletion/file-deletion.service";
import { buildDocumentKey } from "../../../../../storage/s3/buildDocumentKey";
import { S3Service } from "../../../../../storage/s3/s3.service";
import { capitalizeWords } from "../../../../../util/capitalizer";
import {
  NotificationAudience,
  NotificationType,
} from "../../../../notification/enum/notification.enum";
import { AdminNotificationService } from "../../../../notification/services/admin-notification.service";
import { NotificationRealtimePublisher } from "../../../../notification-realtime/services/notification-realtime-publisher.service";
import { DocumentAuditDirection } from "../../../audit/entity/document-audit.entity";
import { DocumentAuditService } from "../../../audit/service/document-audit.service";
import { DocumentFileService } from "../../../document-file/service/document-file.service";
import { generateDocumentCode } from "../../../utils/document-code.util";
import { OutgoingDocumentReadRepository } from "../../repository/outgoing-documents.read.repository";
import { OutgoingDocumentWriteRepository } from "../../repository/outgoing-documents.write.repository";
import { CreateOutgoingDocumentCommand } from "./create-outgoing-document.command";

@CommandHandler(CreateOutgoingDocumentCommand)
@Injectable()
export class CreateOutgoingDocumentHandler
  implements ICommandHandler<CreateOutgoingDocumentCommand>
{
  private readonly logger = new Logger(CreateOutgoingDocumentHandler.name);

  constructor(
    private readonly writeRepository: OutgoingDocumentWriteRepository,
    private readonly readRepository: OutgoingDocumentReadRepository,
    private readonly dataSource: DataSource,
    private readonly documentFileService: DocumentFileService,
    private readonly s3Service: S3Service,
    private readonly documentAudit: DocumentAuditService,

    private readonly fileDeletion: FileDeletionJobService,
    private readonly notification: AdminNotificationService,
    private readonly realtimePublisher: NotificationRealtimePublisher,
  ) {}

  async execute(command: CreateOutgoingDocumentCommand) {
    const { dto, file, uploaderId } = command;

    const objectKey = buildDocumentKey("outgoing");
    let uploadCompleted = false;

    // Safety net, committed on its own connection BEFORE the upload.
    // If the process dies or the transaction rolls back, this job deletes the orphan.
    const cleanupJobId = await this.fileDeletion.protectUpload(objectKey);

    try {
      await this.s3Service.upload(objectKey, file.buffer, file.mimetype);
      uploadCompleted = true;

      const result = await this.dataSource.transaction(async (manager) => {
        await this.writeRepository.acquireLock(
          manager,
          capitalizeWords(dto.subject),
          capitalizeWords(dto.to),
        );

        const duplicateResult = await this.readRepository.checkDuplicates(manager, {
          subject: dto.subject,
          to: dto.to,
          force: dto.force,
        });

        if (duplicateResult.type === "conflict")
          throw new ConflictException({
            code: "OUTGOING_DOCUMENT_DUPLICATE_CONFLICT",
            message:
              "An incoming document with the same subject and document source already exists.",
            conflicts: duplicateResult.conflicts,
          });

        const documentFile = await this.documentFileService.create(
          {
            file_name: file.originalname,
            object_key: objectKey,
            uploader_id: uploaderId,
          },
          manager,
        );
        const savedDocument = await this.writeRepository.create(
          {
            document_file_id: documentFile.id,
            subject: capitalizeWords(dto.subject),
            to: capitalizeWords(dto.to),
            date_prepared: dto.date_prepared,
            summary: dto.summary,
          },
          manager,
        );

        const code = generateDocumentCode("outgoing", savedDocument.tracking_sequence);
        await this.documentFileService.updateCode(documentFile.id, code, manager);

        await this.documentAudit.recordCreated(
          {
            document_id: savedDocument.id,
            tracking_code: code,
            direction: DocumentAuditDirection.OUTGOING,
            subject: savedDocument.subject,
            actor_id: uploaderId,
          },
          manager,
        );

        const notification = await this.notification.notifyOutgoingCreated(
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
          res: {
            id: savedDocument.id,
            documentFileId: documentFile.id,
            code,
          },
          notification,
        };
      });

      this.realtimePublisher.publishCreated({
        id: result.notification.id,
        type: NotificationType.OUTGOING_CREATED,
        audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
        receiverId: null,
        divisionId: null,
        actorId: uploaderId,
      });

      return result.res;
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
