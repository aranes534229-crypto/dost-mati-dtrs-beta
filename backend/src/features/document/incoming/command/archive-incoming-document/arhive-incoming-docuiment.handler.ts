import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { IncomingDocumentAssignmentsReadRepository } from "../../repository/incoming-document-assignment-repository/incoming-document-assignment.read.repository";
import { IncomingDocumentsWriteRepository } from "../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { ArchiveIncomingDocumentCommand } from "./archive-incoming-document.command";

@CommandHandler(ArchiveIncomingDocumentCommand)
@Injectable()
export class ArchiveIncomingDocumentHandler
  implements ICommandHandler<ArchiveIncomingDocumentCommand>
{
  constructor(
    private readonly incomingDocumentWriteRepository: IncomingDocumentsWriteRepository,
    private readonly incomingDocumentReadRepository: IncomingDocumentAssignmentsReadRepository,
  ) {}

  async execute(command: ArchiveIncomingDocumentCommand): Promise<void> {
    const { incomingDocumentId, archivedBy } = command;

    const archived = await this.incomingDocumentWriteRepository.archive(
      incomingDocumentId,
      archivedBy,
    );

    if (archived) {
      return;
    }

    const exists = await this.incomingDocumentReadRepository.findById(incomingDocumentId);

    if (!exists) {
      throw new NotFoundException({
        code: "INCOMING_DOCUMENT_NOT_FOUND",
        message: "Incoming document not found.",
      });
    }

    throw new ConflictException({
      code: "INCOMING_DOCUMENT_ALREADY_ARCHIVED",
      message: "Incoming document has already been archived.",
    });
  }
}
