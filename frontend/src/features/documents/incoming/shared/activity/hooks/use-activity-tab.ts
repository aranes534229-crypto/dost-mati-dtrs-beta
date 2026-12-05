import { useCallback, useMemo } from "react";
import { toYmd } from "../../../../../../components/ui/date/date-constants";
import { useInfiniteScrollSentinel } from "../../../../../../hooks/user-infinite-scroll-sentinel";
import { formatDayLabel } from "../../../../../../utils/dateFormatter";
import type { IncomingDocumentActivity } from "../../../types/incoming-document-activity.types";
import { useIncomingDocumentActivities } from "./api/use-incoming-document-activities";

export interface ActivityGroup {
  /** Local-calendar "YYYY-MM-DD". */
  key: string;
  /** "Today", "Yesterday", or e.g. "Mon, Nov 17, 2026". */
  label: string;
  entries: IncomingDocumentActivity[];
}

/**
 * Splits newest-first activities into consecutive same-day groups (local time).
 * Grouping runs over every loaded page, so a day that spans two pages still
 * ends up as one group.
 *
 * Assumes the API returns activities newest-first. Only *consecutive* same-day
 * entries are merged, so out-of-order data would split a day into several groups.
 */
export function groupByDay(entries: IncomingDocumentActivity[]): ActivityGroup[] {
  const groups: ActivityGroup[] = [];
  const now = new Date();

  for (const entry of entries) {
    const date = new Date(entry.created_at);
    const key = toYmd(date);
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.entries.push(entry);
    } else {
      groups.push({ key, label: formatDayLabel(date, now), entries: [entry] });
    }
  }
  return groups;
}

/**
 * State for the Activity tab.
 *
 * A read-only, cursor-paginated infinite query plus an infinite-scroll
 * sentinel that loads the next page. Only the loaded pages are in memory.
 * There are no filters, so the query key never changes while the tab is open.
 */
export function useActivityTab(incomingDocumentId: string) {
  const query = useIncomingDocumentActivities(incomingDocumentId);
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query;

  const items = useMemo(
    () => query.data?.pages.flatMap((page) => page.data) ?? [],
    [query.data],
  );

  const groups = useMemo(() => groupByDay(items), [items]);

  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Paused while a page load is in flight, and after a failed page load (so a
  // failure can't retry in a loop; the user taps "Try again" instead).
  const { rootRef: scrollRef, sentinelRef } = useInfiniteScrollSentinel<HTMLDivElement>({
    onIntersect: loadMore,
    enabled:
      Boolean(hasNextPage) && !query.isFetchingNextPage && !query.isFetchNextPageError,
  });

  /* ------------------------------ view flags ------------------------------ */

  /** The first page failed and there is nothing to show. */
  const fullError = query.isError && items.length === 0;

  const showFooter = !query.isLoading && !fullError && items.length > 0;

  const countLabel = items.length === 1 ? "event" : "events";

  return {
    query,
    items,
    /** Activities grouped by day, newest day first. */
    groups,
    hasMore: Boolean(hasNextPage),
    isLoadingMore: isFetchingNextPage,
    loadMoreFailed: query.isFetchNextPageError,
    loadMore,
    scrollRef,
    sentinelRef,

    fullError,
    showFooter,
    /** "event" or "events", already pluralised for `items.length`. */
    countLabel,
  };
}
