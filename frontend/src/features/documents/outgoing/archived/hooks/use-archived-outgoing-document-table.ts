import { useCallback, useMemo, useState } from "react";
import { useDebounce } from "use-debounce";
import { useInfiniteScrollSentinel } from "../../../../../hooks/user-infinite-scroll-sentinel";
import { DEFAULT_ARCHIVED_SORT } from "../constants";
import type { ArchivedOutgoingDocumentRow } from "../types/archived-outgoing-document-row.type";
import type { ArchivedOutgoingDocumentSort } from "../types/outgoing-archived-document.type";
import { mapArchivedOutgoingDocumentsResponse } from "../utils/MapArchivedOutgoingDocuments";
import { useArchivedOutgoingDocuments } from "./api/use-archived-outgoing-documents";

export function useArchivedOutgoingDocumentsTable() {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<ArchivedOutgoingDocumentSort>(DEFAULT_ARCHIVED_SORT);

  const [debouncedSearch] = useDebounce(search.trim(), 400);

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      sort,
    }),
    [debouncedSearch, sort],
  );

  const {
    data,
    isLoading,
    isError,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useArchivedOutgoingDocuments(filters);

  const documents = useMemo<ArchivedOutgoingDocumentRow[]>(
    () =>
      data
        ? data.pages.flatMap((page) => mapArchivedOutgoingDocumentsResponse(page.data))
        : [],
    [data],
  );

  const hasFilters = !!search || sort !== DEFAULT_ARCHIVED_SORT;

  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Mobile cards and the desktop table are two distinct scroll containers,
  // each needs its own IntersectionObserver + root.
  const mobileScroll = useInfiniteScrollSentinel<HTMLDivElement>({
    onIntersect: loadMore,
    enabled: hasNextPage,
  });
  const desktopScroll = useInfiniteScrollSentinel<HTMLDivElement>({
    onIntersect: loadMore,
    enabled: hasNextPage,
  });

  const clearFilters = useCallback(() => {
    setSearch("");
    setSort(DEFAULT_ARCHIVED_SORT);
  }, []);

  // Row-action targets. Modals/panels get wired up later.
  const [viewTarget, setViewTarget] = useState<ArchivedOutgoingDocumentRow | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<ArchivedOutgoingDocumentRow | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<ArchivedOutgoingDocumentRow | null>(
    null,
  );

  return {
    isLoading,
    isError,
    error,
    documents,
    hasFilters,
    clearFilters,
    search,
    setSearch,
    sort,
    setSort,
    hasNextPage,
    isFetchingNextPage,
    mobileScrollRef: mobileScroll.rootRef,
    mobileSentinelRef: mobileScroll.sentinelRef,
    desktopScrollRef: desktopScroll.rootRef,
    desktopSentinelRef: desktopScroll.sentinelRef,
    viewTarget,
    setViewTarget,
    restoreTarget,
    setRestoreTarget,
    deleteTarget,
    setDeleteTarget,
  };
}
