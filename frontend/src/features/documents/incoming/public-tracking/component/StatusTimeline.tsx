import { formatDateTime } from "../../../../../utils/dateFormatter";
import { getStatusLabel } from "../constant";
import type { TrackingStatusHistory } from "../types/incoming-document-tracking.types";

/** A tracking-response entry (no id) or a paginated history entry (has an id). */
export type TimelineEntry = TrackingStatusHistory & { id?: string };

interface Props {
  /** Newest first. The first entry is marked as the latest. */
  entries: TimelineEntry[];
}

export default function StatusTimeline({ entries }: Props) {
  return (
    <ol aria-label="Status updates">
      {entries.map((entry, i) => {
        const isLatest = i === 0;
        const isLast = i === entries.length - 1;
        const changed = entry.status_from !== entry.status_to;

        return (
          <li
            key={entry.id ?? `${entry.created_at}-${i}`}
            className="relative flex gap-3 pb-5 last:pb-0"
          >
            {/* Vertical axis down to the next node */}
            {!isLast && (
              <span
                aria-hidden="true"
                className="absolute -bottom-1 left-[7px] top-5 w-0.5 bg-gray-200"
              />
            )}

            <span
              aria-hidden="true"
              className={`relative z-10 mt-1 h-4 w-4 shrink-0 rounded-full border-2 ${
                isLatest
                  ? "border-secondary bg-secondary ring-4 ring-secondary/15"
                  : "border-gray-300 bg-white"
              }`}
            />

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <p className="text-theme-sm font-semibold text-gray-800">
                  {getStatusLabel(entry.status_to)}
                </p>
                {isLatest && (
                  <span className="rounded-full bg-secondary/10 px-2 py-0.5 text-[11px] font-medium text-secondary">
                    Latest
                  </span>
                )}
              </div>

              {changed && (
                <p className="text-theme-xs text-gray-500">
                  Changed from {getStatusLabel(entry.status_from)}
                </p>
              )}

              {entry.remarks && (
                <div className="mt-2 rounded-lg bg-gray-50 px-3 py-2">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">
                    Remarks
                  </p>
                  <p className="mt-0.5 whitespace-pre-line break-words text-theme-sm text-gray-600">
                    {entry.remarks}
                  </p>
                </div>
              )}

              <p className="mt-1.5 text-theme-xs text-gray-400">
                <time dateTime={entry.created_at}>
                  {formatDateTime(entry.created_at)}
                </time>
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
