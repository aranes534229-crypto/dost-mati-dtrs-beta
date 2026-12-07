import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArchivedIncomingDocumentService } from "../../../service/arhived-incoming-document.service";

export function useRestoreIncomingDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => ArchivedIncomingDocumentService.restore(id),

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["archived-incoming-documents"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["incoming-documents"],
        }),
      ]);

      toast.success(
        "Incoming document restored successfully. It will now appear in the active Incoming Documents table.",
      );
    },
  });
}
