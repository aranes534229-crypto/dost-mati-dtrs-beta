import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { OutgoingArchivedDocumentService } from "../../../service/outgoing-archived-document.service";

export function useDeleteOutgoingArchivedDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => OutgoingArchivedDocumentService.delete(id),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["archived-outgoing-documents"],
      });

      toast.success("Outgoing document permanently deleted.");
    },

    onError: () => {
      toast.error("Failed to delete outgoing document.");
    },
  });
}
