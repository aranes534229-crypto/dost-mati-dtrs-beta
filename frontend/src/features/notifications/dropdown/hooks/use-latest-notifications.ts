import { useMemo } from "react";
import { NotificationSortOrder } from "../../enums/notification.enums";
import { useNotifications } from "../../shared/hooks/api/use-notification";
import type { NotificationResponse } from "../../types/notification.type";

/** How many recent notifications the dropdown shows. */
export const LATEST_NOTIFICATION_LIMIT = 10;

export function useLatestNotifications() {
  const query = useNotifications({
    sort: NotificationSortOrder.NEWEST,
  });

  // Only the first page: the dropdown never paginates.
  const notifications: NotificationResponse[] = useMemo(
    () => query.data?.pages[0]?.data ?? [],
    [query.data],
  );

  // Counted from the latest items only, so the badge caps out at the limit ("9+").
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  return {
    notifications,
    unreadCount,
    isLoading: query.isLoading,
    // Only show an error when there is nothing to display.
    isError: query.isError && notifications.length === 0,
    retry: () => query.refetch(),
  };
}
