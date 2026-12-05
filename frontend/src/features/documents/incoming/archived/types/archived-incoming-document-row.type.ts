import type { ArchivedIncomingDocumentResponse } from "./archived-incoming-document.types";

export interface ArchivedIncomingDocumentRow {
  id: string;
  trackingNo: string;
  subject: string;
  documentFrom: string;
  dateReceived: string;
  archivedAt: string;
  archivedByName: string;
  archivedByPosition: string;
  /** Full fetcher response, used by "View details" later on. */
  raw: ArchivedIncomingDocumentResponse;
}
