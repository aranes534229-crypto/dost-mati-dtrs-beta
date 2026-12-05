import { formatDate, formatDateTime } from "../../../../utils/dateFormatter";
import type { ArchivedIncomingDocumentResponse } from "../archived/types/archived-incoming-document.types";
import type { ArchivedIncomingDocumentRow } from "../archived/types/archived-incoming-document-row.type";

export function mapArchivedIncomingDocument(
  doc: ArchivedIncomingDocumentResponse,
): ArchivedIncomingDocumentRow {
  return {
    id: doc.id,
    // Assumption: `code` is the display tracking number, falling back to the sequence.
    trackingNo: doc.code,
    subject: doc.subject,
    documentFrom: doc.document_from,
    dateReceived: formatDate(doc.date_received),
    archivedAt: formatDateTime(doc.archived_at),
    archivedByName: doc.archived_by_name ?? "Unknown",
    archivedByPosition: doc.archived_by_position ?? "",
    raw: doc,
  };
}

export function mapArchivedIncomingDocumentsResponse(
  docs: ArchivedIncomingDocumentResponse[],
): ArchivedIncomingDocumentRow[] {
  return docs.map(mapArchivedIncomingDocument);
}
