import {
  DetailField,
  DetailFieldGrid,
} from "../../../../../components/master-detail/DetailPanel";
import { formatDate, formatDateTime } from "../../../../../utils/dateFormatter";
import type { OutgoingDocumentDetailsResponse } from "../types/outgoing-document-details.types";
import OutgoingDetailsCard from "./OutgoingDetialsCard";

interface OutgoingRecordDetailsCardProps {
  doc: OutgoingDocumentDetailsResponse;
}

export default function OutgoingRecordDetailsCard({
  doc,
}: OutgoingRecordDetailsCardProps) {
  if (!doc) return;

  return (
    <OutgoingDetailsCard eyebrow="Record" title="Record details">
      <DetailFieldGrid>
        <DetailField label="Date received">
          {doc.date_received ? formatDate(doc.date_received) : "—"}
        </DetailField>
        <DetailField label="Received by">{doc.received_by ?? "—"}</DetailField>
        <DetailField label="Created at">{formatDateTime(doc.created_at)}</DetailField>
        {doc.archived_at && (
          <DetailField label="Archived at">{formatDateTime(doc.archived_at)}</DetailField>
        )}
      </DetailFieldGrid>
    </OutgoingDetailsCard>
  );
}
