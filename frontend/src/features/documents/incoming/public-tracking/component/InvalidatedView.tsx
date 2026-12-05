import { formatDateTime } from "../../../../../utils/dateFormatter";
import type { InvalidatedTrackingResponse } from "../types/incoming-document-tracking.types";
import DocumentCard from "./DocumentCard";
import NoteCard from "./NoteCard";
import TrackingColumns from "./TrackingColumns";

export default function InvalidatedView({ data }: { data: InvalidatedTrackingResponse }) {
  const reason = data.invalidation_response;

  return (
    <TrackingColumns
      main={<DocumentCard fileName={data.document_file.file_name} />}
      aside={
        <NoteCard
          variant="danger"
          title="Message from the office"
          date={reason ? formatDateTime(reason.created_at) : undefined}
        >
          {reason?.response ? (
            <p>{reason.response}</p>
          ) : (
            <p>No message was left with this decision.</p>
          )}
          <p className="mt-3 text-theme-xs text-gray-500">
            If you need help, please contact the Provincial Engineering Office.
          </p>
        </NoteCard>
      }
    />
  );
}
