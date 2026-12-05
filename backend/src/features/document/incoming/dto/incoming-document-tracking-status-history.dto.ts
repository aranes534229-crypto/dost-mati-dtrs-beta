import { IncomingDocumentStatus } from "../entities/incoming-document-entity";

export class IncomingDocumentTrackingStatusHistoryDto {
  id!: string;

  incoming_document_id!: string;

  status_from!: IncomingDocumentStatus;

  status_to!: IncomingDocumentStatus;

  remarks!: string | null;

  created_at!: Date;
}
