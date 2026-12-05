import type { StatusInfo } from "../constant";
import type { IncomingDocumentTrackingResponse } from "../types/incoming-document-tracking.types";
import IncomingView from "./IncomingView";
import InvalidatedView from "./InvalidatedView";
import ProgressTracker from "./ProgressTracker";
import QueueView from "./QueueView";
import RefreshBar from "./RefresherBar";
import StatusBanner from "./StatusBanner";

interface Props {
  token: string;
  data: IncomingDocumentTrackingResponse;
  info: StatusInfo;
  lastCheckedAt: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export default function TrackingContent({
  token,
  data,
  info,
  lastCheckedAt,
  isRefreshing,
  onRefresh,
}: Props) {
  return (
    <div className="space-y-4">
      <StatusBanner info={info} />

      {info.step !== null && (
        <ProgressTracker step={info.step} finished={info.finished} />
      )}

      {data.status === "queue" && <QueueView data={data} />}
      {data.status === "invalidated" && <InvalidatedView data={data} />}
      {data.status === "incoming" && <IncomingView data={data} token={token} />}

      <RefreshBar
        lastCheckedAt={lastCheckedAt}
        isRefreshing={isRefreshing}
        onRefresh={onRefresh}
      />
    </div>
  );
}
