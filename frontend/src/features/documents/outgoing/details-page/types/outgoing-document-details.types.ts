import type { OutgoingDocumentStatus } from "../../list/types/outgoing-document.type";

export interface OutgoingDocumentDetailsResponse {
  id: string;
  document_file_id: string;
  code: string;
  subject: string;
  to: string;
  summary: string;
  date_prepared: string;
  date_received: string | null;
  received_by: string | null;
  status: OutgoingDocumentStatus;
  created_at: string;
  archived_at: string | null;
  archived_by_id: string | null;
}
