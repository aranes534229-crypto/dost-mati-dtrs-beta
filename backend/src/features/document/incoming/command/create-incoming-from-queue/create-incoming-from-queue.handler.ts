import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DataSource } from "typeorm";
import { capitalizeWords } from "../../../../../util/capitalizer";
import {
  NotificationAudience,
  NotificationType,
} from "../../../../notification/enum/notification.enum";
import { AdminNotificationService } from "../../../../notification/services/admin-notification.service";
import { UserNotificationService } from "../../../../notification/services/user-notification.service";
import { NotificationRealtimePublisher } from "../../../../notification-realtime/services/notification-realtime-publisher.service";
import { DocumentAuditDirection } from "../../../audit/entity/document-audit.entity";
import { DocumentAuditService } from "../../../audit/service/document-audit.service";
import { DocumentFileService } from "../../../document-file/service/document-file.service";
import { ExtractedDocumentQueueService } from "../../../extracted-document-queue/service/extracted-document-queue.service";
import { generateDocumentCode } from "../../../utils/document-code.util";
import { IncomingDocumentsReadRepository } from "../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { AssignmentCounterService } from "../../services/assignment-counter.service";
import { CreateIncomingFromQueueCommand } from "./create-incoming-from-queue.command";

@CommandHandler(CreateIncomingFromQueueCommand)
@Injectable()
export class CreateIncomingFromQueueHandler
  implements ICommandHandler<CreateIncomingFromQueueCommand>
{
  constructor(
    private readonly dataSource: DataSource,
    private readonly extractedDocumentQueueService: ExtractedDocumentQueueService,
    private readonly incomingWriteRepository: IncomingDocumentsWriteRepository,
    private readonly incomingReadRepository: IncomingDocumentsReadRepository,
    private readonly documentFileService: DocumentFileService,
    private readonly counterService: AssignmentCounterService,
    private readonly documentAudit: DocumentAuditService,
    private readonly adminNotification: AdminNotificationService,
    private readonly userNotification: UserNotificationService,
    private readonly realtimePublisher: NotificationRealtimePublisher,
  ) {}

  async execute(command: CreateIncomingFromQueueCommand) {
    const { queueId, dto, uploaderId } = command;

    const result = await this.dataSource.transaction(async (manager) => {
      await this.incomingWriteRepository.acquireLock(
        manager,
        capitalizeWords(dto.subject),
        capitalizeWords(dto.document_from),
      );

      const duplicateResult = await this.incomingReadRepository.checkDuplicates(manager, {
        subject: dto.subject,
        documentFrom: dto.document_from,
        force: dto.force,
      });

      if (duplicateResult.type === "conflict") {
        throw new ConflictException({
          code: "INCOMING_DOCUMENT_DUPLICATE_CONFLICT",
          message:
            "An incoming document with the same subject and document source already exists.",
          conflicts: duplicateResult.conflicts,
        });
      }

      const queue = await this.extractedDocumentQueueService.approveIfPending(
        queueId,
        manager,
      );

      const documentFileId = queue.document_file_id;

      const documentFile = await this.documentFileService.findById(
        documentFileId,
        manager,
      );

      if (!documentFile) {
        throw new NotFoundException("The requested document file could not be found.");
      }

      const savedDocument = await this.incomingWriteRepository.create(
        {
          document_file_id: documentFileId,
          subject: capitalizeWords(dto.subject),
          document_from: capitalizeWords(dto.document_from),
          recipient: capitalizeWords(dto.recipient),
          date_received: dto.date_received,
          summary: dto.summary,
        },
        manager,
      );

      const code = generateDocumentCode("incoming", savedDocument.tracking_sequence);
      await this.documentFileService.updateCode(documentFileId, code, manager);

      // Create assignment counter matrix.
      await this.counterService.createIncomingDocumentCount(savedDocument.id, manager);

      await this.documentAudit.recordCreatedFromQueue(
        {
          document_id: savedDocument.id,
          subject: savedDocument.subject,
          tracking_code: code,
          direction: DocumentAuditDirection.INCOMING,
          actor_id: uploaderId,
        },
        manager,
      );

      // Persist admin notification.
      const adminNotification =
        await this.adminNotification.notifyIncomingCreatedFromQueue(
          {
            documentId: savedDocument.id,
            documentCode: code,
            subject: savedDocument.subject,
            actorId: uploaderId,
          },
          manager,
        );

      // Persist uploader notification.
      const userNotification = await this.userNotification.notifyQueueDocumentApproved(
        {
          queueDocumentId: queueId,
          receiverId: documentFile.uploader_id ?? "",
          subject: savedDocument.subject,
          actorId: uploaderId,
        },
        manager,
      );

      return {
        id: savedDocument.id,
        documentFileId,
        code,
        adminNotificationId: adminNotification.id,
        userNotificationId: userNotification.id,
        receiverId: documentFile.uploader_id,
      };
    });

    // Publish admin notification after successful transaction commit.
    this.realtimePublisher.publishCreated({
      id: result.adminNotificationId,
      type: NotificationType.INCOMING_CREATED_FROM_QUEUE,
      audience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
      receiverId: null,
      divisionId: null,
      actorId: uploaderId,
    });

    // Publish uploader notification after successful transaction commit.
    if (result.receiverId) {
      this.realtimePublisher.publishCreated({
        id: result.userNotificationId,
        type: NotificationType.QUEUE_DOCUMENT_APPROVED,
        audience: NotificationAudience.USER,
        receiverId: result.receiverId,
        divisionId: null,
        actorId: uploaderId,
      });
    }

    // Keep internal notification metadata out of the API response.
    const { adminNotificationId, userNotificationId, receiverId, ...response } = result;

    return response;
  }
}
