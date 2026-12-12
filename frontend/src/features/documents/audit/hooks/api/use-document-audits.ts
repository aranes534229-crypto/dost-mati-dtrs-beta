import {
  keepPreviousData,
  queryOptions,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";
import { DocumentAuditService } from "../../service/document-audit.service";
import type { FindDocumentAuditsParams } from "../../types/find-document-audits.types";

export type DocumentAuditFilters = Pick<
  FindDocumentAuditsParams,
  "search" | "direction" | "event" | "limit"
>;

/**
 * Shared by useQuery and the prefetch below, so both hit the exact same cache
 * entry. The staleTime stops the page we just prefetched from being
 * refetched immediately when the user clicks "Next".
 */
const documentAuditsPageOptions = (
  filters: DocumentAuditFilters,
  cursor: string | undefined,
) =>
  queryOptions({
    queryKey: ["document-audits", "page", filters, cursor ?? null] as const,
    queryFn: () => DocumentAuditService.findAll({ ...filters, cursor }),
    staleTime: 30_000,
  });

export function useDocumentAudits(
  filters: DocumentAuditFilters,
  cursor: string | undefined,
) {
  const queryClient = useQueryClient();

  const query = useQuery({
    ...documentAuditsPageOptions(filters, cursor),
    // Keep the current rows on screen while the next page loads.
    placeholderData: keepPreviousData,
  });

  // Warm the cache for the next page so "Next" feels instant.
  const nextCursor = query.data?.nextCursor ?? undefined;
  const isPlaceholderData = query.isPlaceholderData;

  useEffect(() => {
    if (!nextCursor || isPlaceholderData) return;
    // queryClient.query() replaces the deprecated prefetchQuery(). Unlike
    // prefetchQuery it rejects on failure, so swallow the error: a failed
    // prefetch is harmless, because the real fetch runs on "Next".
    queryClient
      .query(documentAuditsPageOptions(filters, nextCursor))
      .catch(() => undefined);
  }, [nextCursor, isPlaceholderData, filters, queryClient]);

  return query;
}
