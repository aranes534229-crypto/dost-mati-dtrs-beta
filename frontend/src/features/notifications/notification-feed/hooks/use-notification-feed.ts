import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import { useUser } from "../../../../context/currentUser/use-user";
import { useInfiniteScrollSentinel } from "../../../../hooks/user-infinite-scroll-sentinel";
import { getApiErrorMessage } from "../../../../lib/api-error";
import {
  NotificationSortOrder,
  type NotificationType,
} from "../../enums/notification.enums";
import { useHasUnreadNotifications } from "../../shared/hooks/api/use-has-un-read-notifications";
import { useNotifications } from "../../shared/hooks/api/use-notification";
import { groupByDay } from "../../utils/notification-format";
import { getTypeOptionGroups } from "../constants";
import { useMarkAllNotificationsAsRead } from "./api/use-mark-all-notification-as-read";
import { useMarkNotificationAsRead } from "./api/use-mark-notification-read";

export type ReadFilter = "all" | "unread";

const HAS_UNREAD_KEY = ["notification-un-read"] as const;

export function useNotificationFeed() {
  const { currentUser } = useUser();
  const roleId = currentUser?.role_id;
  const queryClient = useQueryClient();

  const [readFilter, setReadFilter] = useState<ReadFilter>("all");
  const [selectedType, setType] = useState<NotificationType | "">("");
  const [sort, setSort] = useState<NotificationSortOrder>(NotificationSortOrder.NEWEST);

  const typeOptionGroups = useMemo(() => getTypeOptionGroups(roleId), [roleId]);

  // A type the current role isn't allowed to filter by is treated as "All types".
  const type: NotificationType | "" = useMemo(() => {
    if (selectedType === "") return "";
    const allowed = typeOptionGroups.some((group) =>
      group.options.some((option) => option.value === selectedType),
    );
    return allowed ? selectedType : "";
  }, [selectedType, typeOptionGroups]);

  const query = useNotifications({
    type: type || undefined,
    unreadOnly: readFilter === "unread" ? true : undefined,
    sort,
  });

  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = query;

  const notifications = useMemo(
    () => query.data?.pages.flatMap((page) => page.data) ?? [],
    [query.data],
  );

  // Grouped after flattening so a day that spans two pages stays one section.
  const groups = useMemo(() => groupByDay(notifications), [notifications]);

  // ── Unread status (drives the "Mark all as read" button) ────────────────
  // Account-wide: true when the user has at least one unread notification,
  // regardless of the current filters.
  const hasUnreadQuery = useHasUnreadNotifications();

  // If the status request itself fails, don't lock the button forever:
  // fall back to enabling it whenever there is something in the list.
  const canMarkAllRead = hasUnreadQuery.isError
    ? notifications.length > 0
    : hasUnreadQuery.data === true;

  // ── Mark as read ────────────────────────────────────────────────────────
  // Both mutations invalidate ["notifications"] on success, so the feed
  // refetches and the unread state / "Unread" filter update on their own.
  // The unread-status query uses a different key, so it is invalidated here.
  const markReadMutation = useMarkNotificationAsRead();
  const markAllReadMutation = useMarkAllNotificationsAsRead();

  const { mutate: mutateMarkRead, reset: resetMarkRead } = markReadMutation;
  const {
    mutate: mutateMarkAllRead,
    reset: resetMarkAllRead,
    isPending: isMarkingAll,
  } = markAllReadMutation;

  const refreshUnreadStatus = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: HAS_UNREAD_KEY });
  }, [queryClient]);

  // Fire-and-forget: no need to wait on the request.
  const markRead = useCallback(
    (id: string) => {
      // Only one action error is shown at a time: a new action clears the other.
      resetMarkAllRead();
      mutateMarkRead(id, { onSuccess: refreshUnreadStatus });
    },
    [mutateMarkRead, resetMarkAllRead, refreshUnreadStatus],
  );

  const markAllRead = useCallback(() => {
    // Guard against double clicks while a request is in flight.
    if (isMarkingAll) return;
    resetMarkRead();
    mutateMarkAllRead(undefined, { onSuccess: refreshUnreadStatus });
  }, [isMarkingAll, mutateMarkAllRead, resetMarkRead, refreshUnreadStatus]);

  // Messages come from the shared API error helper (handles 429, validation
  // arrays, idempotency codes, network failures, etc.). A new attempt resets
  // the mutation, so a stale error disappears on its own.
  const markAllReadError = markAllReadMutation.isError
    ? getApiErrorMessage(
        markAllReadMutation.error,
        "Couldn't mark all notifications as read.",
      )
    : null;

  const markReadError = markReadMutation.isError
    ? getApiErrorMessage(
        markReadMutation.error,
        "Couldn't mark the notification as read.",
      )
    : null;

  const actionError = markAllReadError ?? markReadError;

  const dismissActionError = useCallback(() => {
    resetMarkRead();
    resetMarkAllRead();
  }, [resetMarkRead, resetMarkAllRead]);

  // ── Infinite scroll ─────────────────────────────────────────────────────
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const { rootRef, sentinelRef } = useInfiniteScrollSentinel<HTMLDivElement>({
    onIntersect: loadMore,
    // Pause auto-loading after a failed page so we don't hammer the API in a loop.
    enabled: hasNextPage && !isFetchNextPageError,
  });

  function resetFilters() {
    setReadFilter("all");
    setType("");
  }

  return {
    roleId,
    readFilter,
    setReadFilter,
    type,
    setType,
    sort,
    setSort,
    hasFilters: readFilter !== "all" || type !== "",
    resetFilters,
    notifications,
    groups,
    typeOptionGroups,
    markRead,
    markAllRead,
    isMarkingAll,
    canMarkAllRead,
    actionError,
    dismissActionError,
    isLoading: query.isLoading,
    // Only a full-screen error when there is nothing to show; a failed
    // refetch or next page must never wipe an already-loaded list.
    isFatalError: query.isError && notifications.length === 0,
    // Only used by the error state's Retry button (live updates will come via socket).
    retry: () => query.refetch(),
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    retryNextPage: () => fetchNextPage(),
    scrollRef: rootRef,
    sentinelRef,
  };
}
