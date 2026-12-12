import { useInfiniteQuery } from "@tanstack/react-query";
import { NotificationService } from "../../../service/notification.service";
import type { FindNotificationsParams } from "../../../types/notification.type";

type NotificationFilters = Pick<FindNotificationsParams, "type" | "unreadOnly" | "sort">;

export function useNotifications(filters: NotificationFilters) {
  return useInfiniteQuery({
    queryKey: ["notifications", filters],

    initialPageParam: undefined as string | undefined,

    queryFn: ({ pageParam, signal }) =>
      NotificationService.findAll(
        {
          ...filters,
          cursor: pageParam,
        },
        signal,
      ),

    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}
