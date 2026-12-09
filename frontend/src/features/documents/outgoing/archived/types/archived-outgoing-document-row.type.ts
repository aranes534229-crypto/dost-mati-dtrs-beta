import type { ArchivedOutgoingDocumentResponse } from "./outgoing-archived-document.type";

export interface ArchivedOutgoingDocumentRow {
  id: string;
  trackingNo: string;
  subject: string;
  to: string;
  datePrepared: string;
  archivedAt: string;
  archivedByName: string;
  archivedByPosition: string | null;
  /** Original API payload, used by the details modal later. */
  raw: ArchivedOutgoingDocumentResponse;
}
