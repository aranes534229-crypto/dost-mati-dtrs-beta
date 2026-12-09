import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DataSource } from "typeorm";
import { OutgoingDocumentReadRepository } from "../../repository/outgoing-documents.read.repository";
import { OutgoingDocumentWriteRepository } from "../../repository/outgoing-documents.write.repository";
import { RestoreOutgoingDocumentCommand } from "./restore-outgoing-document.command";

@Injectable()
@CommandHandler(RestoreOutgoingDocumentCommand)
export class RestoreOutgoingDocumentHandler
  implements ICommandHandler<RestoreOutgoingDocumentCommand>
{
  constructor(
    private readonly dataSource: DataSource,
    private readonly outgoingDocumentWriteRepository: OutgoingDocumentWriteRepository,
    private readonly outgoingDocumentReadRepository: OutgoingDocumentReadRepository,
  ) {}

  async execute(command: RestoreOutgoingDocumentCommand): Promise<void> {
    const { id } = command;

    await this.dataSource.transaction(async (manager) => {
      const document = await this.outgoingDocumentReadRepository.findForUpdate(
        manager,
        id,
      );

      if (!document) {
        const existing = await manager.getRepository("outgoing_documents").findOne({
          where: { id },
          select: { id: true },
        });

        if (!existing) {
          throw new NotFoundException("Outgoing document not found.");
        }

        throw new ConflictException("Outgoing document is not archived.");
      }

      const restored = await this.outgoingDocumentWriteRepository.restore(manager, id);

      if (!restored) {
        throw new ConflictException("Failed to restore outgoing document.");
      }
    });
  }
}
