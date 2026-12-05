import { RefreshCw } from "lucide-react";
import { formatTime } from "../../../../../utils/dateFormatter";

interface Props {
  /** ISO string of the last successful check. */
  lastCheckedAt: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export default function RefreshBar({ lastCheckedAt, isRefreshing, onRefresh }: Props) {
  return (
    <div className="flex items-center justify-between gap-3 px-1">
      <p className="text-theme-xs text-gray-400">
        {lastCheckedAt ? `Last checked at ${formatTime(lastCheckedAt)}` : ""}
      </p>
      <button
        type="button"
        onClick={onRefresh}
        disabled={isRefreshing}
        className="inline-flex items-center gap-1.5 text-theme-xs font-medium text-secondary transition-colors hover:text-secondary/80 disabled:opacity-60"
      >
        <RefreshCw
          className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
          aria-hidden="true"
        />
        {isRefreshing ? "Checking..." : "Refresh"}
      </button>
    </div>
  );
}
