import { useMutation, useQueryClient } from "@tanstack/react-query";
import { NotificationService } from "../../../service/notification.service";

export const useMarkAllNotificationsAsRead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: NotificationService.markAllAsRead,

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
};
