import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { IncomingDocumentService } from "../../../../../service/incoming-document-service";

export function useArchiveIncomingDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => IncomingDocumentService.archive(id),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["incoming-documents"],
      });

      toast.success("Incoming document archived successfully.");
    },
  });
}
