import { useMutation, useQueryClient } from "@tanstack/react-query";
import { outgoingDocumentService } from "../../../service/outgoing-document.service";

export const useArchiveOutgoingDocument = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => outgoingDocumentService.archive(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["outgoing-documents"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["archived-outgoing-documents"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["document-audits"],
        }),
      ]);
    },
  });
};
