import { useCallback, useMemo } from "react";
import { useInfiniteScrollSentinel } from "../../../../../hooks/user-infinite-scroll-sentinel";
import { useIncomingDocumentTrackingStatusHistories } from "./api/use-incoming-document-tracking-status-histories";

interface Options {
  token: string;
  /** True once the client expands the history. Nothing is fetched before that. */
  enabled: boolean;
}

/**
 * State for the "all updates" list on the public tracking page.
 *
 * A cursor-paginated infinite query plus an infinite-scroll sentinel, the same
 * approach as the Status History tab. Only the loaded pages are kept in memory.
 *
 * Assumes the API returns entries newest-first, so the first entry is the
 * latest change (the one the tracking response also sends as
 * `first_status_history`).
 */
export function useTrackingHistory({ token, enabled }: Options) {
  const query = useIncomingDocumentTrackingStatusHistories({ token, enabled });
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query;

  const entries = useMemo(
    () => query.data?.pages.flatMap((page) => page.data) ?? [],
    [query.data],
  );

  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Paused while a page load is in flight, and after a failed page load (so a
  // failure can't retry in a loop; the client taps "Try again" instead).
  const { rootRef: scrollRef, sentinelRef } = useInfiniteScrollSentinel<HTMLDivElement>({
    onIntersect: loadMore,
    enabled:
      enabled &&
      Boolean(hasNextPage) &&
      !isFetchingNextPage &&
      !query.isFetchNextPageError,
  });

  return {
    /** Every loaded entry, newest first. */
    entries,
    /** First page is loading. */
    isLoading: query.isLoading,
    /** First page failed and there is nothing to show. */
    hasError: query.isError && entries.length === 0,
    hasMore: Boolean(hasNextPage),
    isLoadingMore: isFetchingNextPage,
    loadMoreFailed: query.isFetchNextPageError,
    loadMore,
    /** Retries the first page. */
    retry: () => {
      void query.refetch();
    },
    scrollRef,
    sentinelRef,
  };
}
