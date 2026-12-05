import { useCallback, useMemo, useState } from "react";
import { useDebounce } from "use-debounce";
import { useInfiniteScrollSentinel } from "../../../../../hooks/user-infinite-scroll-sentinel";
import { mapArchivedIncomingDocumentsResponse } from "../../utils/MapArchivedIncomingDocuments";
import { DEFAULT_ARCHIVED_SORT } from "../constants";
import type { ArchivedIncomingDocumentSortOrder } from "../types/archived-incoming-document.types";
import type { ArchivedIncomingDocumentRow } from "../types/archived-incoming-document-row.type";
import { useArchivedIncomingDocuments } from "./api/use-archived-incoming-documents";

export function useArchivedIncomingDocumentsTable() {
  const [search, setSearch] = useState("");
  const [sort, setSort] =
    useState<ArchivedIncomingDocumentSortOrder>(DEFAULT_ARCHIVED_SORT);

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
  } = useArchivedIncomingDocuments(filters);

  const documents = useMemo<ArchivedIncomingDocumentRow[]>(
    () =>
      data
        ? data.pages.flatMap((page) => mapArchivedIncomingDocumentsResponse(page.data))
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
  const [viewTarget, setViewTarget] = useState<ArchivedIncomingDocumentRow | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<ArchivedIncomingDocumentRow | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<ArchivedIncomingDocumentRow | null>(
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
