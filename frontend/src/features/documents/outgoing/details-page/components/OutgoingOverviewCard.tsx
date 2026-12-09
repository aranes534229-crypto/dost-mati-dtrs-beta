import {
  DetailField,
  DetailFieldGrid,
} from "../../../../../components/master-detail/DetailPanel";
import { formatDate } from "../../../../../utils/dateFormatter";
import type { OutgoingDocumentDetailsResponse } from "../types/outgoing-document-details.types";
import OutgoingDetailsCard from "./OutgoingDetialsCard";

interface OutgoingOverviewCardProps {
  doc: OutgoingDocumentDetailsResponse;
}

export default function OutgoingOverviewCard({ doc }: OutgoingOverviewCardProps) {
  return (
    <OutgoingDetailsCard eyebrow="Overview" title="Document overview">
      <div className="space-y-6">
        <div className="space-y-2">
          <h3 className="text-theme-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Summary
          </h3>
          {doc.summary ? (
            <p className="whitespace-pre-line text-theme-sm leading-relaxed text-gray-600 dark:text-gray-300">
              {doc.summary}
            </p>
          ) : (
            <p className="text-theme-sm italic text-gray-500 dark:text-gray-400">
              No summary available.
            </p>
          )}
        </div>

        <DetailFieldGrid>
          <DetailField label="To">{doc.to}</DetailField>
          <DetailField label="Date prepared">
            {doc.date_prepared ? formatDate(doc.date_prepared) : "—"}
          </DetailField>
        </DetailFieldGrid>
      </div>
    </OutgoingDetailsCard>
  );
}
