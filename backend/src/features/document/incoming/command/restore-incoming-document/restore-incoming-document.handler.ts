import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DataSource } from "typeorm";
import { IncomingDocumentsReadRepository } from "../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { RestoreIncomingDocumentCommand } from "./restore-incoming-document.command";

@Injectable()
@CommandHandler(RestoreIncomingDocumentCommand)
export class RestoreIncomingDocumentHandler
  implements ICommandHandler<RestoreIncomingDocumentCommand>
{
  constructor(
    private readonly dataSource: DataSource,
    private readonly readtRepository: IncomingDocumentsReadRepository,
    private readonly writeRepository: IncomingDocumentsWriteRepository,
  ) {}

  async execute(command: RestoreIncomingDocumentCommand): Promise<boolean> {
    const { incomingDocumentId } = command;

    return this.dataSource.transaction(async (manager) => {
      const incomingDocument = await this.readtRepository.findForUpdate(
        manager,
        incomingDocumentId,
      );

      if (!incomingDocument) {
        throw new NotFoundException("Incoming document not found.");
      }

      if (!incomingDocument.archived_at) {
        throw new ConflictException("Incoming document is not archived.");
      }

      const restored = await this.writeRepository.restore(manager, incomingDocumentId);

      if (!restored) {
        throw new ConflictException(
          "Unable to restore incoming document. Please try again.",
        );
      }

      return true;
    });
  }
}
