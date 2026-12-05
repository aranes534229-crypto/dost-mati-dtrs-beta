import { Calendar } from "lucide-react";
import { formatDateTime } from "../../../../../utils/dateFormatter";
import type { QueueTrackingResponse } from "../types/incoming-document-tracking.types";
import DocumentCard from "./DocumentCard";
import TrackingColumns from "./TrackingColumns";
import TrackingDetailsCard from "./TrackingDetailsCard";

export default function QueueView({ data }: { data: QueueTrackingResponse }) {
  return (
    <TrackingColumns
      main={<DocumentCard fileName={data.document_file.file_name} />}
      aside={
        <TrackingDetailsCard
          rows={[
            {
              icon: Calendar,
              label: "Submitted on",
              value: formatDateTime(data.queue.created_at),
            },
          ]}
        />
      }
    />
  );
}
