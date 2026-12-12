export class DeleteIncomingDocumentCommand {
  constructor(
    public readonly incomingDocumentId: string,
    public readonly actorId: string,
  ) {}
}
