import { useQuery } from "@tanstack/react-query";
import { NotificationService } from "../../../service/notification.service";

export function useHasUnreadNotifications() {
  return useQuery({
    queryKey: ["notification-un-read"],

    queryFn: () => NotificationService.hasUnread(),
  });
}
