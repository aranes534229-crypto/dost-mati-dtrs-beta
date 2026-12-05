import { Building2, Calendar, Clock, User } from "lucide-react";
import { formatDate, formatDateTime } from "../../../../../utils/dateFormatter";
import type { IncomingTrackingResponse } from "../types/incoming-document-tracking.types";
import DocumentCard from "./DocumentCard";
import StatusUpdatesCard from "./StatusUpdatesCard";
import TrackingColumns from "./TrackingColumns";
import TrackingDetailsCard from "./TrackingDetailsCard";

interface Props {
  data: IncomingTrackingResponse;
  token: string;
}

export default function IncomingView({ data, token }: Props) {
  const {
    document_file: file,
    incoming_document: doc,
    first_status_history: latestHistory,
  } = data;

  return (
    <TrackingColumns
      main={
        <>
          <DocumentCard
            subject={doc.subject}
            fileName={file.file_name}
            code={file.code}
          />

          <TrackingDetailsCard
            rows={[
              { icon: Building2, label: "From", value: doc.document_from },
              { icon: User, label: "Recipient", value: doc.recipient },
              {
                icon: Calendar,
                label: "Date received",
                value: formatDate(doc.date_received),
              },
              {
                icon: Clock,
                label: "Last updated",
                value: formatDateTime(doc.updated_at),
              },
            ]}
          />
        </>
      }
      aside={<StatusUpdatesCard token={token} latest={latestHistory} />}
    />
  );
}
