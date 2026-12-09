import { useQuery } from "@tanstack/react-query";
import { outgoingDocumentService } from "../../../service/outgoing-document.service";

export const outgoingDocumentKeys = {
  detail: (id: string) => ["outgoing-document", id] as const,
};

export function useOutgoingDocumentDetails(id: string) {
  return useQuery({
    queryKey: outgoingDocumentKeys.detail(id),
    queryFn: () => outgoingDocumentService.findOne(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
}
