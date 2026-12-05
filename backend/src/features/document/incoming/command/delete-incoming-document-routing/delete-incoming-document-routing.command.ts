export class DeleteIncomingDocumentRoutingCommand {
  constructor(
    public readonly routingId: string,
    public readonly unrouteBy: string,
  ) {}
}
