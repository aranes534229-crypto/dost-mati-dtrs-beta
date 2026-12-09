import { ICommand } from "@nestjs/cqrs";

export class DeleteOutgoingDocumentCommand implements ICommand {
  constructor(public readonly outgoingDocumentId: string) {}
}
