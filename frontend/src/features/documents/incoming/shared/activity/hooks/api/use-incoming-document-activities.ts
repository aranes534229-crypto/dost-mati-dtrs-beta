import { useInfiniteQuery } from "@tanstack/react-query";
import { findIncomingDocumentActivities } from "../../../../service/incoming-document-activity.service";

interface UseIncomingDocumentActivitiesOptions {
  limit?: number;
}

export function useIncomingDocumentActivities(
  incomingDocumentId: string,
  options?: UseIncomingDocumentActivitiesOptions,
) {
  const limit = options?.limit ?? 20;

  return useInfiniteQuery({
    queryKey: ["incoming-document-activities", incomingDocumentId, { limit }],

    queryFn: ({ pageParam }) =>
      findIncomingDocumentActivities(incomingDocumentId, {
        limit,
        cursor: pageParam,
      }),

    initialPageParam: undefined as string | undefined,

    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,

    enabled: Boolean(incomingDocumentId),

    staleTime: 5 * 60 * 1000,

    retry: 1,
  });
}
