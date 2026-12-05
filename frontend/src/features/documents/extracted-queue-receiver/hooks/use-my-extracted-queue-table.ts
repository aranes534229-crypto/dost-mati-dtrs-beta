import { useCallback, useMemo, useState } from "react";
import { useDebounce } from "use-debounce";
import { useInfiniteScrollSentinel } from "../../../../hooks/user-infinite-scroll-sentinel";
import type { Decision } from "../../extraction/types/extraction-types";
import { useRegenerateTrackingModal } from "../../incoming/shared/tracking/hooks/use-regenerate-tracking-modal";
import type {
  ExtractedDocumentQueueSort,
  ExtractedDocumentQueueStatus,
  MyExtractedDocumentQueue,
} from "../types/extracted-queue-receiver-types";
import { useMyExtractedDocumentQueues } from "./api/use-my-extracted-document-queues";
import { useDeleteQueueModal } from "./use-delete-queue-modal";

export function useMyExtractedQueueTable() {
  const [search, setSearch] = useState("");
  const [filterDecision, setFilterDecision] = useState<Decision | "All">("All");
  const [filterStatus, setFilterStatus] = useState<ExtractedDocumentQueueStatus | "All">(
    "All",
  );
  const [sort, setSort] = useState<ExtractedDocumentQueueSort>("newest");

  const [debouncedSearch] = useDebounce(search, 400);

  const {
    data,
    isLoading,
    isError,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useMyExtractedDocumentQueues({
    file_name: debouncedSearch.trim() || undefined,
    decision: filterDecision === "All" ? undefined : filterDecision,
    status: filterStatus === "All" ? undefined : filterStatus,
    sort,
  });

  const items = useMemo<MyExtractedDocumentQueue[]>(
    () => (data ? data.pages.flatMap((page) => page.data) : []),
    [data],
  );

  const hasFilters =
    !!search.trim() ||
    filterDecision !== "All" ||
    filterStatus !== "All" ||
    sort !== "newest";

  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const mobileScroll = useInfiniteScrollSentinel<HTMLDivElement>({
    onIntersect: loadMore,
    enabled: hasNextPage,
  });
  const desktopScroll = useInfiniteScrollSentinel<HTMLDivElement>({
    onIntersect: loadMore,
    enabled: hasNextPage,
  });

  function clearFilters() {
    setSearch("");
    setFilterDecision("All");
    setFilterStatus("All");
    setSort("newest");
  }

  function toggleSort() {
    setSort((prev) => (prev === "newest" ? "oldest" : "newest"));
  }

  const deleteModal = useDeleteQueueModal();

  // Tracking link / QR regeneration for the selected row.
  const [trackingTarget, setTrackingTarget] = useState<MyExtractedDocumentQueue | null>(
    null,
  );
  const trackingModal = useRegenerateTrackingModal();

  const openTracking = useCallback(
    (item: MyExtractedDocumentQueue) => {
      setTrackingTarget(item);
      trackingModal.open(item.document_file_id);
    },
    [trackingModal.open],
  );

  const closeTracking = useCallback(() => {
    trackingModal.close();
    setTrackingTarget(null);
  }, [trackingModal.close]);

  return {
    isLoading,
    isError,
    error,
    items,
    hasFilters,
    clearFilters,
    search,
    setSearch,
    filterDecision,
    setFilterDecision,
    filterStatus,
    setFilterStatus,
    sort,
    toggleSort,
    hasNextPage,
    isFetchingNextPage,
    mobileScrollRef: mobileScroll.rootRef,
    mobileSentinelRef: mobileScroll.sentinelRef,
    desktopScrollRef: desktopScroll.rootRef,
    desktopSentinelRef: desktopScroll.sentinelRef,
    deleteModal,
    trackingModal,
    trackingTarget,
    openTracking,
    closeTracking,
  };
}
