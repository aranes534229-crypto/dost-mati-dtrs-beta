import { useCallback, useMemo, useState } from "react";
import { useDebounce } from "use-debounce";
import {
  type DateRange,
  EMPTY_RANGE,
  hasRange,
} from "../../../../../components/ui/date/date-constants";
import { useInfiniteScrollSentinel } from "../../../../../hooks/user-infinite-scroll-sentinel";
import {
  DEFAULT_DATE_FIELD,
  DEFAULT_SORT,
  DEFAULT_STATUS,
  type StatusFilter,
} from "../constants";
import type {
  OutgoingDocumentDateField,
  OutgoingDocumentSort,
} from "../types/outgoing-document.type";
import type { OutgoingDocumentRow } from "../types/outgoing-document-row.type";
import { mapOutgoingDocumentsResponse } from "../utils/mapOutgoingDocuments";
import { useOutgoingDocuments } from "./api/use-outgoing-documents";

export function useOutgoingDocumentsTable() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>(DEFAULT_STATUS);
  const [dateField, setDateField] =
    useState<OutgoingDocumentDateField>(DEFAULT_DATE_FIELD);
  // DateRangeFilter only ever emits a complete range or an empty one, so
  // startDate <= endDate always holds (the backend 400s otherwise).
  const [dateRange, setDateRange] = useState<DateRange>(EMPTY_RANGE);
  const [sort, setSort] = useState<OutgoingDocumentSort>(DEFAULT_SORT);

  const [debouncedSearch] = useDebounce(search.trim(), 400);

  const hasDateFilter = hasRange(dateRange);

  // dateField only matters while a range is set, so it is left out of the
  // request (and the query key) otherwise — changing it alone refetches nothing.
  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      status: status || undefined,
      sort,
      dateField: hasDateFilter ? dateField : undefined,
      startDate: dateRange.start || undefined,
      endDate: dateRange.end || undefined,
    }),
    [debouncedSearch, status, sort, hasDateFilter, dateField, dateRange],
  );

  const {
    data,
    isLoading,
    isError,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isPlaceholderData,
  } = useOutgoingDocuments(filters);

  const documents = useMemo<OutgoingDocumentRow[]>(
    () =>
      data ? data.pages.flatMap((page) => mapOutgoingDocumentsResponse(page.data)) : [],
    [data],
  );

  const hasFilters =
    !!search ||
    status !== DEFAULT_STATUS ||
    hasDateFilter ||
    dateField !== DEFAULT_DATE_FIELD ||
    sort !== DEFAULT_SORT;

  // Don't paginate off placeholder data: its cursor belongs to the previous filters.
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isPlaceholderData) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, isPlaceholderData, fetchNextPage]);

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
    setStatus(DEFAULT_STATUS);
    setDateField(DEFAULT_DATE_FIELD);
    setDateRange(EMPTY_RANGE);
    setSort(DEFAULT_SORT);
  }, []);

  return {
    isLoading,
    isError,
    error,
    documents,
    hasFilters,
    clearFilters,
    search,
    setSearch,
    status,
    setStatus,
    dateField,
    setDateField,
    dateRange,
    setDateRange,
    sort,
    setSort,
    hasNextPage,
    isFetchingNextPage,
    mobileScrollRef: mobileScroll.rootRef,
    mobileSentinelRef: mobileScroll.sentinelRef,
    desktopScrollRef: desktopScroll.rootRef,
    desktopSentinelRef: desktopScroll.sentinelRef,
  };
}
