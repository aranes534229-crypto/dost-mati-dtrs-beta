import {
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DataSource } from "typeorm";
import { FileDeletionStore } from "../../../../../storage/file-deletion/file-deletion.store";
import { DocumentFileRepository } from "../../../document-file/repository/document-file.repository";
import { DocumentTrackingTokenRepository } from "../../../document-file/repository/document-tracking-token.repository";
import { IncomingDocumentsReadRepository } from "../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { DeleteIncomingDocumentCommand } from "./delete-incoming-document.command";

@CommandHandler(DeleteIncomingDocumentCommand)
export class DeleteIncomingDocumentHandler
  implements ICommandHandler<DeleteIncomingDocumentCommand>
{
  constructor(
    private readonly dataSource: DataSource,
    private readonly incomingReadRepository: IncomingDocumentsReadRepository,
    private readonly incomingWriteRepository: IncomingDocumentsWriteRepository,
    private readonly documentTrackingTokenRepository: DocumentTrackingTokenRepository,
    private readonly documentFileRepository: DocumentFileRepository,
    private readonly fileDeletionStore: FileDeletionStore,
  ) {}

  async execute(command: DeleteIncomingDocumentCommand): Promise<void> {
    const { incomingDocumentId } = command;

    await this.dataSource.transaction(async (manager) => {
      const incomingDocument = await this.incomingReadRepository.findForUpdate(
        manager,
        incomingDocumentId,
      );

      if (!incomingDocument) {
        throw new NotFoundException("Incoming document not found.");
      }

      if (!incomingDocument.archived_at || !incomingDocument.archived_by_id) {
        throw new ConflictException(
          "Incoming document must be archived before it can be deleted.",
        );
      }

      const documentFileId = incomingDocument.document_file_id;

      const documentFile = await this.documentFileRepository.findById(
        documentFileId,
        manager,
      );

      if (!documentFile) {
        throw new NotFoundException("Document file not found.");
      }

      await this.fileDeletionStore.enqueue(manager, documentFile.object_key);

      await this.documentTrackingTokenRepository.deleteByDocumentFileId(
        manager,
        documentFileId,
      );

      const incomingDeleted = await this.incomingWriteRepository.delete(
        manager,
        incomingDocumentId,
      );

      if (!incomingDeleted) {
        throw new InternalServerErrorException("Failed to delete incoming document.");
      }

      const documentFileDeleted = await this.documentFileRepository.delete(
        documentFileId,
        manager,
      );

      if (!documentFileDeleted) {
        throw new InternalServerErrorException("Failed to delete document file.");
      }
    });
  }
}
