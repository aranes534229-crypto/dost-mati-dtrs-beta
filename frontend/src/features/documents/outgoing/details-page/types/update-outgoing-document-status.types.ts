import type { OutgoingDocumentStatus } from "../../list/types/outgoing-document.type";

export interface UpdateOutgoingDocumentStatusPayload {
  status: OutgoingDocumentStatus;
  received_by?: string;
  date_received?: string;
}
