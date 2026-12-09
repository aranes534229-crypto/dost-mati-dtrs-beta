import type { OutgoingDocumentStatus } from "./outgoing-document.type";

export interface OutgoingDocumentRow {
  id: string;
  trackingNo: string;
  subject: string;
  recipient: string;
  status: OutgoingDocumentStatus;
  datePrepared: string;
  dateUploaded: string;
}
