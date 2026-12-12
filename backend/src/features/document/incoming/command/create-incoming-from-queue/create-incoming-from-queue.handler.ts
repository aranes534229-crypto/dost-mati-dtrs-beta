import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DataSource } from "typeorm";
import { capitalizeWords } from "../../../../../util/capitalizer";
import { AdminNotificationService } from "../../../../notification/services/admin-notification.service";
import { UserNotificationService } from "../../../../notification/services/user-notification.service";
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
  ) {}

  async execute(command: CreateIncomingFromQueueCommand) {
    const { queueId, dto, uploaderId } = command;

    return this.dataSource.transaction(async (manager) => {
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

      if (duplicateResult.type === "conflict")
        throw new ConflictException({
          code: "INCOMING_DOCUMENT_DUPLICATE_CONFLICT",
          message:
            "An incoming document with the same subject and document source already exists.",
          conflicts: duplicateResult.conflicts,
        });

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

      // create assignment counter matrix (global counter only; routing
      // counters are created when a division is routed to the document)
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

      await this.adminNotification.notifyIncomingCreatedFromQueue(
        {
          documentId: savedDocument.id,
          documentCode: code,
          subject: savedDocument.subject,
          actorId: uploaderId,
        },
        manager,
      );

      await this.userNotification.notifyQueueDocumentApproved(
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
      };
    });
  }
}
