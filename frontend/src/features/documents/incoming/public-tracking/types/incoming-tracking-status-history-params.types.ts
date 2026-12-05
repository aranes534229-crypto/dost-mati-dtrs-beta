import type { IncomingDocumentStatus } from "../../types/incoming-document.type";

export interface IncomingDocumentTrackingStatusHistoryParams {
  limit?: number;
  cursor?: string;
}

export interface IncomingDocumentTrackingStatusHistory {
  id: string;
  incoming_document_id: string;

  status_from: IncomingDocumentStatus;
  status_to: IncomingDocumentStatus;

  remarks: string | null;

  created_at: string;
}
