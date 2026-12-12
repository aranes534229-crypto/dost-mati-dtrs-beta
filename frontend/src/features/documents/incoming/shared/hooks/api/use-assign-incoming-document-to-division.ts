import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { IncomingDocumentService } from "../../../service/incoming-document-service";
import type { AssignIncomingDocumentToDivisionDto } from "../../../types/assign-incoming-document-to-dto-division.type";

export const useAssignIncomingDocumentToDivision = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dto: AssignIncomingDocumentToDivisionDto) =>
      IncomingDocumentService.assignIncomingDocumentToDivision(dto),

    onSuccess: async (_, dto) => {
      toast.success("Document assigned to division successfully.");

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["assigned-division-notice-counts"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["incoming-document-activities", dto.incomingDocumentId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["incoming-documents"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["division-incoming-document-assignments"],
        }),
      ]);
    },
  });
};
