import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { useParams } from "react-router";
import { getApiErrorMessage, getErrorStatus } from "../../../../../lib/api-error";
import { getStatusInfo } from "../constant";
import { useIncomingDocumentTracking } from "./api/use-incoming-document-tracking";
import { TRACKING_STATUS_HISTORIES_KEY } from "./api/use-incoming-document-tracking-status-histories";

export type TrackingErrorKind = "invalid-link" | "rate-limited" | "unavailable";

const INVALID_LINK_STATUSES = [400, 401, 403, 404, 410];
/** Only these statuses carry a message that is written for the client (NotFoundException). */
const SERVER_MESSAGE_STATUSES = [404, 410];

function getErrorKind(error: unknown): TrackingErrorKind {
  const status = getErrorStatus(error);
  if (status === 429) return "rate-limited";
  return status && INVALID_LINK_STATUSES.includes(status)
    ? "invalid-link"
    : "unavailable";
}

/** The backend's NotFound message (e.g. "This tracking link is invalid..."), if any. */
function getInvalidLinkMessage(error: unknown): string | null {
  const status = getErrorStatus(error);
  if (!status || !SERVER_MESSAGE_STATUSES.includes(status)) return null;
  return getApiErrorMessage(error, "") || null;
}

/** Everything the public tracking page needs: token, data, loading/error state, refresh. */
export function useTrackingPage() {
  const { token = "" } = useParams<{ token: string }>();
  const query = useIncomingDocumentTracking(token);
  const queryClient = useQueryClient();

  const data = query.data ?? null;
  const statusInfo = useMemo(() => (data ? getStatusInfo(data) : null), [data]);

  // When the latest status change moves (manual refresh, window refocus, ...),
  // the cached "all updates" list is out of date. Mark it stale so an open list
  // refetches and a closed one refetches next time it is expanded.
  const latestUpdateAt =
    data?.status === "incoming" ? data.first_status_history?.created_at : undefined;

  useEffect(() => {
    if (!latestUpdateAt) return;
    void queryClient.invalidateQueries({
      queryKey: [TRACKING_STATUS_HISTORIES_KEY, token],
    });
  }, [latestUpdateAt, token, queryClient]);

  // No token in the URL: the query is disabled, so treat it as a bad link.
  const errorKind: TrackingErrorKind | null = !token
    ? "invalid-link"
    : query.isError
      ? getErrorKind(query.error)
      : null;

  const errorMessage =
    errorKind === "invalid-link" && query.isError
      ? getInvalidLinkMessage(query.error)
      : null;

  return {
    token,
    data,
    statusInfo,
    errorKind,
    /** Server-provided message for invalid links, null when none (use the default copy). */
    errorMessage,
    isLoading: !!token && query.isPending,
    isRefreshing: query.isFetching,
    /** ISO string, so it works with the shared formatTime(). */
    lastCheckedAt: query.dataUpdatedAt
      ? new Date(query.dataUpdatedAt).toISOString()
      : null,
    refresh: () => {
      void query.refetch();
    },
  };
}
