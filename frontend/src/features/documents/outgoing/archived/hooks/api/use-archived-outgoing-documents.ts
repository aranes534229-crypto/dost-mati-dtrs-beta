import { useInfiniteQuery } from "@tanstack/react-query";
import { OutgoingArchivedDocumentService } from "../../../service/outgoing-archived-document.service";
import type { FindArchivedOutgoingDocumentsParams } from "../../types/outgoing-archived-document.type";

type ArchivedOutgoingDocumentFilters = Pick<
  FindArchivedOutgoingDocumentsParams,
  "search" | "sort" | "limit"
>;

export function useArchivedOutgoingDocuments(filters: ArchivedOutgoingDocumentFilters) {
  return useInfiniteQuery({
    queryKey: ["archived-outgoing-documents", filters],

    initialPageParam: undefined as string | undefined,

    queryFn: ({ pageParam }) =>
      OutgoingArchivedDocumentService.findAll({
        ...filters,
        cursor: pageParam,
      }),

    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}
