import { ChevronDown, ChevronUp, MessageSquare } from "lucide-react";
import { useId, useState } from "react";
import Skeleton from "react-loading-skeleton";
import { THIN_SCROLLBAR } from "../../../../../contant/ThinScrollBar";
import { useTrackingHistory } from "../hooks/use-tracking-history";
import type { TrackingStatusHistory } from "../types/incoming-document-tracking.types";
import StatusTimeline from "./StatusTimeline";

interface Props {
  token: string;
  /** Most recent status history, straight from the tracking response. */
  latest: TrackingStatusHistory | null;
}

const focusRing =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40";

function TimelineSkeleton({ rows, label }: { rows: number; label: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="mt-5 space-y-4 pl-7"
    >
      {Array.from({ length: rows }, (_, i) => (
        <div key={i}>
          <Skeleton width={110} height={14} />
          <Skeleton width="80%" height={12} className="mt-1" />
          <Skeleton width={90} height={10} className="mt-1" />
        </div>
      ))}
    </div>
  );
}

function InlineError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-error-200 bg-error-50 px-3 py-2.5"
    >
      <p className="text-theme-xs text-error-700">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="shrink-0 text-theme-xs font-medium text-error-700 underline-offset-2 hover:underline"
      >
        Try again
      </button>
    </div>
  );
}

/**
 * Shows the latest update right away. "View all updates" loads the full
 * history inline (infinite scroll). While the first page loads the latest
 * entry stays on screen; once the list arrives it replaces that entry, because
 * the list already contains it.
 */
export default function StatusUpdatesCard({ token, latest }: Props) {
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const history = useTrackingHistory({ token, enabled: expanded });

  const showFullList = expanded && history.entries.length > 0;

  return (
    <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-theme-xs sm:p-5">
      <h2 className="flex items-center gap-2 text-theme-sm font-semibold text-gray-800">
        <MessageSquare className="h-4 w-4 text-gray-400" aria-hidden="true" />
        Updates from the office
      </h2>

      {!latest ? (
        <p className="mt-2 text-theme-sm text-gray-500">
          There are no updates from the office yet. Please check back soon.
        </p>
      ) : (
        <>
          <div id={panelId} className="mt-4">
            {showFullList ? (
              /* biome-ignore lint/a11y/useSemanticElements: scroll container is typed as HTMLDivElement by useInfiniteScrollSentinel. */
              <div
                ref={history.scrollRef}
                role="region"
                aria-label="All status updates"
                // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be keyboard-focusable (WCAG 2.1.1).
                tabIndex={0}
                className={`max-h-96 overflow-y-auto rounded-lg px-1.5 py-1 lg:max-h-[32rem] ${THIN_SCROLLBAR} ${focusRing}`}
                style={{ overflowAnchor: "none" }}
              >
                <StatusTimeline entries={history.entries} />

                {/* End of history: the reader has reached the first change. */}
                {!history.hasMore && !history.isLoadingMore && (
                  <p className="pt-4 text-center text-theme-xs text-gray-400">
                    Start of history
                  </p>
                )}

                {/* Reaching this element loads the next page. */}
                <div ref={history.sentinelRef} className="h-px" aria-hidden="true" />

                {history.isLoadingMore && (
                  <TimelineSkeleton rows={2} label="Loading more updates" />
                )}

                {history.loadMoreFailed && (
                  <InlineError
                    message="We couldn't load more updates."
                    onRetry={history.loadMore}
                  />
                )}
              </div>
            ) : (
              <>
                <StatusTimeline entries={[latest]} />

                {expanded && history.isLoading && (
                  <TimelineSkeleton rows={2} label="Loading all updates" />
                )}

                {expanded && history.hasError && (
                  <InlineError
                    message="We couldn't load the earlier updates."
                    onRetry={history.retry}
                  />
                )}
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            aria-controls={panelId}
            className={`mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-theme-sm font-medium text-gray-700 transition-colors hover:border-secondary/40 hover:text-secondary ${focusRing}`}
          >
            {expanded ? "Show less" : "View all updates"}
            {expanded ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </>
      )}
    </section>
  );
}
