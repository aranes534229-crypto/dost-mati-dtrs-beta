import {
  DetailField,
  DetailFieldGrid,
} from "../../../../../components/master-detail/DetailPanel";
import { formatDate, formatDateTime } from "../../../../../utils/dateFormatter";
import { PANEL_MAX_H } from "../layout";
import type { OutgoingDocumentDetailsResponse } from "../types/outgoing-document-details.types";
import OutgoingDetailsCard from "./OutgoingDetialsCard";

interface OutgoingDetailsPanelProps {
  doc: OutgoingDocumentDetailsResponse;
}

/**
 * Everything about the record in one panel. The card itself is capped
 * (PANEL_MAX_H) and scrolls when the summary is long. `self-start` stops it
 * stretching to the grid row height.
 */
export default function OutgoingDetailsPanel({ doc }: OutgoingDetailsPanelProps) {
  return (
    <OutgoingDetailsCard
      title="Details"
      className={`custom-scrollbar self-start overflow-y-auto xl:col-start-2 xl:row-start-1 ${PANEL_MAX_H}`}
    >
      <div className="space-y-5">
        <DetailFieldGrid>
          <DetailField label="To">{doc.to}</DetailField>
          <DetailField label="Date prepared">
            {doc.date_prepared ? formatDate(doc.date_prepared) : "—"}
          </DetailField>
          <DetailField label="Date received">
            {doc.date_received ? formatDate(doc.date_received) : "—"}
          </DetailField>
          <DetailField label="Received by">{doc.received_by ?? "—"}</DetailField>
          <DetailField label="Created at">{formatDateTime(doc.created_at)}</DetailField>
          {doc.archived_at && (
            <DetailField label="Archived at">
              {formatDateTime(doc.archived_at)}
            </DetailField>
          )}
        </DetailFieldGrid>

        <div className="space-y-2 border-t border-gray-100 pt-4 dark:border-gray-800">
          <h3 className="text-theme-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Summary
          </h3>
          {doc.summary ? (
            <p className="whitespace-pre-line text-theme-sm leading-relaxed text-gray-600 wrap-break-word dark:text-gray-300">
              {doc.summary}
            </p>
          ) : (
            <p className="text-theme-sm italic text-gray-500 dark:text-gray-400">
              No summary available.
            </p>
          )}
        </div>
      </div>
    </OutgoingDetailsCard>
  );
}
