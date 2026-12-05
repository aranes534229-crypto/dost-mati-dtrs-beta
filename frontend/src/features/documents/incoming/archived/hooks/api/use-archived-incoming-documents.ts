import { useInfiniteQuery } from "@tanstack/react-query";
import { ArchivedIncomingDocumentService } from "../../../service/arhived-incoming-document.service";
import type { FindArchivedIncomingDocumentsParams } from "../../types/archived-incoming-document.types";

type ArchivedIncomingDocumentFilters = Pick<
  FindArchivedIncomingDocumentsParams,
  "search" | "sort"
>;

export function useArchivedIncomingDocuments(filters: ArchivedIncomingDocumentFilters) {
  return useInfiniteQuery({
    queryKey: ["archived-incoming-documents", filters],

    initialPageParam: undefined as string | undefined,

    queryFn: ({ pageParam }) =>
      ArchivedIncomingDocumentService.findAll({
        ...filters,
        cursor: pageParam,
      }),

    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}
