import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DataSource } from "typeorm";
import { DocumentAuditDirection } from "../../../audit/entity/document-audit.entity";
import { DocumentAuditService } from "../../../audit/service/document-audit.service";
import { DocumentFileService } from "../../../document-file/service/document-file.service";
import {
  OutgoingDocumentEntity,
  OutgoingDocumentStatus,
} from "../../entities/outgoing-document-entity";
import { OutgoingDocumentReadRepository } from "../../repository/outgoing-documents.read.repository";
import { OutgoingDocumentWriteRepository } from "../../repository/outgoing-documents.write.repository";
import { ArchiveOutgoingDocumentCommand } from "./archive-outgoing-document.command";
@Injectable()
@CommandHandler(ArchiveOutgoingDocumentCommand)
export class ArchiveOutgoingDocumentHandler
  implements ICommandHandler<ArchiveOutgoingDocumentCommand>
{
  constructor(
    private readonly dataSource: DataSource,
    private readonly outgoingDocumentWriteRepository: OutgoingDocumentWriteRepository,
    private readonly outgoingDocumentReadRepository: OutgoingDocumentReadRepository,
    private readonly documentFileService: DocumentFileService,
    private readonly documentAudit: DocumentAuditService,
  ) {}

  async execute(command: ArchiveOutgoingDocumentCommand): Promise<void> {
    const { id, archivedById } = command;

    await this.dataSource.transaction(async (manager) => {
      const document = await this.outgoingDocumentReadRepository.findForUpdate(
        manager,
        id,
      );

      if (!document) {
        throw new NotFoundException("Outgoing document not found or already archived.");
      }

      if (document.status !== OutgoingDocumentStatus.COMPLETED) {
        throw new ConflictException("Only completed outgoing documents can be archived.");
      }

      const documentFile = await this.documentFileService.findById(
        document.document_file_id,
        manager,
      );

      if (!documentFile)
        throw new NotFoundException("Associated file not found for this document");

      if (!documentFile?.code)
        throw new NotFoundException("Associated file not found for this document");

      const archivedAt = new Date();

      const updated = await this.outgoingDocumentWriteRepository.update(manager, id, {
        archived_at: archivedAt,
        archived_by_id: archivedById,
      } satisfies Partial<OutgoingDocumentEntity>);

      if (!updated) {
        throw new ConflictException("Outgoing document could not be archived.");
      }

      await this.documentAudit.recordArchived(
        {
          document_id: id,
          tracking_code: documentFile.code,
          direction: DocumentAuditDirection.OUTGOING,
          subject: document.subject,
          actor_id: archivedById,
        },
        manager,
      );
    });
  }
}
