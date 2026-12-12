import { OutgoingDocumentStatus } from "../../entities/outgoing-document-entity";

export class UpdateOutgoingDocumentStatusCommand {
  constructor(
    public readonly id: string,
    public readonly status: OutgoingDocumentStatus,
    public readonly changedBy: string,
    public readonly received_by?: string,
    public readonly date_received?: string,
  ) {}
}
