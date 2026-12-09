import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { OutgoingArchivedDocumentService } from "../../../service/outgoing-archived-document.service";

export function useRestoreOutgoingDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => OutgoingArchivedDocumentService.restore(id),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["archived-outgoing-documents"],
      });

      await queryClient.invalidateQueries({
        queryKey: ["outgoing-documents"],
      });

      toast.success("Outgoing document restored successfully.");
    },

    onError: () => {
      toast.error("Failed to restore outgoing document.");
    },
  });
}
