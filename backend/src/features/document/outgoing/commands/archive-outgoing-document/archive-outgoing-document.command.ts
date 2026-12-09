import { ICommand } from "@nestjs/cqrs";

export class ArchiveOutgoingDocumentCommand implements ICommand {
  constructor(
    public readonly id: string,
    public readonly archivedById: string,
  ) {}
}
