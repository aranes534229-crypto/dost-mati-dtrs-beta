import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DataSource } from "typeorm";
import { IncomingDocumentStatus } from "../../entities/incoming-document-entity";
import { IncomingDocumentsReadRepository } from "../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { ArchiveIncomingDocumentCommand } from "./archive-incoming-document.command";

@CommandHandler(ArchiveIncomingDocumentCommand)
@Injectable()
export class ArchiveIncomingDocumentHandler
  implements ICommandHandler<ArchiveIncomingDocumentCommand>
{
  constructor(
    private readonly dataSource: DataSource,
    private readonly incomingDocumentWriteRepository: IncomingDocumentsWriteRepository,
    private readonly incomingDocumentReadRepository: IncomingDocumentsReadRepository,
  ) {}

  async execute(command: ArchiveIncomingDocumentCommand): Promise<void> {
    const { incomingDocumentId, archivedBy } = command;

    await this.dataSource.transaction(async (manager) => {
      const incomingDocument = await this.incomingDocumentReadRepository.findForUpdate(
        manager,
        incomingDocumentId,
      );

      if (!incomingDocument) {
        throw new NotFoundException({
          code: "INCOMING_DOCUMENT_NOT_FOUND",
          message: "Incoming document not found.",
        });
      }

      if (incomingDocument.status !== IncomingDocumentStatus.COMPLETE) {
        throw new ConflictException({
          code: "INCOMING_DOCUMENT_NOT_COMPLETED",
          message: "Only completed incoming documents can be archived.",
        });
      }

      if (incomingDocument.archived_at) {
        throw new ConflictException({
          code: "INCOMING_DOCUMENT_ALREADY_ARCHIVED",
          message: "Incoming document has already been archived.",
        });
      }

      await this.incomingDocumentWriteRepository.archive(
        incomingDocumentId,
        archivedBy,
        manager,
      );
    });
  }
}
