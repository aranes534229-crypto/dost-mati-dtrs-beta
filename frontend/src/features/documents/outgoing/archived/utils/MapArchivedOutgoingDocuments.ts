import { formatDate, formatDateTime } from "../../../../../utils/dateFormatter";
import type { ArchivedOutgoingDocumentRow } from "../types/archived-outgoing-document-row.type";
import type { ArchivedOutgoingDocumentResponse } from "../types/outgoing-archived-document.type";

export function mapArchivedOutgoingDocumentsResponse(
  documents: ArchivedOutgoingDocumentResponse[],
): ArchivedOutgoingDocumentRow[] {
  return documents.map((doc) => ({
    id: doc.id,
    trackingNo: doc.code,
    subject: doc.subject,
    to: doc.to,
    datePrepared: formatDate(doc.date_prepared),
    archivedAt: formatDateTime(doc.archived_at),
    archivedByName: doc.archived_by_name ?? "Unknown",
    archivedByPosition: doc.archived_by_position,
    raw: doc,
  }));
}
