import { useInfiniteQuery } from "@tanstack/react-query";
import { IncomingDocumentTrackingService } from "../../service/incoming-document-tracking.service";
import type { IncomingDocumentTrackingStatusHistoryParams } from "../../types/incoming-tracking-status-history-params.types";

export const TRACKING_STATUS_HISTORIES_KEY =
  "incoming-document-tracking-status-histories";

type TrackingStatusHistoryFilters = IncomingDocumentTrackingStatusHistoryParams & {
  token: string;
  /** Lets the caller fetch lazily (e.g. only once the client expands the history). */
  enabled?: boolean;
};

export const useIncomingDocumentTrackingStatusHistories = ({
  token,
  limit = 20,
  enabled = true,
}: TrackingStatusHistoryFilters) => {
  return useInfiniteQuery({
    queryKey: [TRACKING_STATUS_HISTORIES_KEY, token, { limit }],

    queryFn: ({ pageParam }) =>
      IncomingDocumentTrackingService.getStatusHistories(token, {
        limit,
        cursor: pageParam,
      }),

    initialPageParam: undefined as string | undefined,

    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,

    enabled: enabled && Boolean(token),

    staleTime: 5 * 60 * 1000,

    retry: 1,
  });
};
