import {
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DataSource } from "typeorm";

import { FileDeletionStore } from "../../../../../storage/file-deletion/file-deletion.store";
import { DocumentAuditDirection } from "../../../audit/entity/document-audit.entity";
import { DocumentAuditService } from "../../../audit/service/document-audit.service";
import { DocumentFileRepository } from "../../../document-file/repository/document-file.repository";
import { DocumentTrackingTokenRepository } from "../../../document-file/repository/document-tracking-token.repository";
import { OutgoingDocumentReadRepository } from "../../repository/outgoing-documents.read.repository";
import { OutgoingDocumentWriteRepository } from "../../repository/outgoing-documents.write.repository";
import { DeleteOutgoingDocumentCommand } from "./delete-outgoing-document.command";

@CommandHandler(DeleteOutgoingDocumentCommand)
export class DeleteOutgoingDocumentHandler
  implements ICommandHandler<DeleteOutgoingDocumentCommand>
{
  constructor(
    private readonly dataSource: DataSource,
    private readonly outgoingReadRepository: OutgoingDocumentReadRepository,
    private readonly outgoingWriteRepository: OutgoingDocumentWriteRepository,
    private readonly documentTrackingTokenRepository: DocumentTrackingTokenRepository,
    private readonly documentFileRepository: DocumentFileRepository,
    private readonly fileDeletionStore: FileDeletionStore,
    private readonly documentAudit: DocumentAuditService,
  ) {}

  async execute(command: DeleteOutgoingDocumentCommand): Promise<void> {
    const { outgoingDocumentId, actorId } = command;

    await this.dataSource.transaction(async (manager) => {
      const outgoingDocument = await this.outgoingReadRepository.findForUpdate(
        manager,
        outgoingDocumentId,
      );

      if (!outgoingDocument) {
        throw new NotFoundException("Outgoing document not found.");
      }

      if (!outgoingDocument.archived_at || !outgoingDocument.archived_by_id) {
        throw new ConflictException(
          "Outgoing document must be archived before it can be deleted.",
        );
      }

      const documentFileId = outgoingDocument.document_file_id;

      const documentFile = await this.documentFileRepository.findById(
        documentFileId,
        manager,
      );

      if (!documentFile)
        throw new NotFoundException("Associated file not found for this document");

      if (!documentFile.code) throw new NotFoundException("Document file code not found");

      await this.documentTrackingTokenRepository.deleteByDocumentFileId(
        manager,
        documentFileId,
      );

      const outgoingDeleted = await this.outgoingWriteRepository.delete(
        manager,
        outgoingDocumentId,
      );

      if (!outgoingDeleted) {
        throw new InternalServerErrorException("Failed to delete outgoing document.");
      }

      const documentFileDeleted = await this.documentFileRepository.delete(
        documentFileId,
        manager,
      );

      if (!documentFileDeleted) {
        throw new InternalServerErrorException("Failed to delete document file.");
      }

      await this.documentAudit.recordDeleted(
        {
          document_id: outgoingDocument.id,
          tracking_code: documentFile.code,
          direction: DocumentAuditDirection.OUTGOING,
          subject: outgoingDocument.subject,
          actor_id: actorId,
        },
        manager,
      );
      await this.fileDeletionStore.enqueue(manager, documentFile.object_key);
    });
  }
}
