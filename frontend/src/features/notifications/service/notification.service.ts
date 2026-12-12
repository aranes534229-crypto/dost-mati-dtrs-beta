import { apiClient } from "../../../lib/api-client";
import type { PaginatedResponse } from "../../../type/paginated-response.type";
import type {
  FindNotificationsParams,
  NotificationResponse,
} from "../types/notification.type";

export const NotificationService = {
  async hasUnread(): Promise<boolean> {
    const { data } = await apiClient.get<boolean>("/notifications/has-unread");

    return data;
  },

  async findAll(
    params: FindNotificationsParams,
    signal?: AbortSignal,
  ): Promise<PaginatedResponse<NotificationResponse>> {
    const { data } = await apiClient.get<PaginatedResponse<NotificationResponse>>(
      "/notifications",
      {
        params,
        signal,
      },
    );

    return data;
  },

  async markAsRead(notificationId: string): Promise<void> {
    await apiClient.patch(`/notifications/${notificationId}/read`);
  },

  async markAllAsRead(): Promise<void> {
    await apiClient.patch("/notifications/read-all");
  },
};
