export class ArchiveIncomingDocumentCommand {
  constructor(
    public readonly incomingDocumentId: string,
    public readonly archivedBy: string,
  ) {}
}
