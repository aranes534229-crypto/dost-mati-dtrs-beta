import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArchivedIncomingDocumentService } from "../../../service/arhived-incoming-document.service";

export function useDeleteIncomingDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => ArchivedIncomingDocumentService.delete(id),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["archived-incoming-documents"],
      });

      toast.success("Incoming document deleted successfully.");
    },

    onError: () => {
      toast.error("Failed to delete incoming document. Please try again.");
    },
  });
}
