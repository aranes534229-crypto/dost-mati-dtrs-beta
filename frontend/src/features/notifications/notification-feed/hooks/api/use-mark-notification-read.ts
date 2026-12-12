import { useMutation, useQueryClient } from "@tanstack/react-query";
import { NotificationService } from "../../../service/notification.service";

export function useMarkNotificationAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationId: string) =>
      NotificationService.markAsRead(notificationId),

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["notifications"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["notification-un-read"],
        }),
      ]);
    },
  });
}
