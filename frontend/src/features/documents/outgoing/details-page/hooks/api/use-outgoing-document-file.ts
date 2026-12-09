import { useQuery } from "@tanstack/react-query";
import { outgoingDocumentService } from "../../../service/outgoing-document.service";

interface UseOutgoingDocumentFileOptions {
  id: string | undefined;
  enabled: boolean;
}

export function useOutgoingDocumentFile({ id, enabled }: UseOutgoingDocumentFileOptions) {
  return useQuery({
    queryKey: ["outgoing-document-file", id],
    queryFn: ({ signal }) => {
      if (!id) {
        throw new Error("Outgoing document ID is required.");
      }

      return outgoingDocumentService.getFile(id, signal);
    },
    enabled: enabled && Boolean(id),
    staleTime: 5 * 60_000,
    gcTime: 5 * 60_000,
    retry: 1,
  });
}
