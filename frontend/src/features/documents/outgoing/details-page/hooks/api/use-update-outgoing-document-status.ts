import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { OutgoingDocumentStatus } from "../../../list/types/outgoing-document.type";
import { outgoingDocumentService } from "../../../service/outgoing-document.service";

interface UpdateOutgoingDocumentStatusVariables {
  id: string;
  status: OutgoingDocumentStatus;
  received_by?: string;
  date_received?: string;
}

export function useUpdateOutgoingDocumentStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      status,
      received_by,
      date_received,
    }: UpdateOutgoingDocumentStatusVariables) =>
      outgoingDocumentService.updateStatus(id, {
        status,
        received_by,
        date_received,
      }),

    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["outgoing-documents"],
      });

      queryClient.invalidateQueries({
        queryKey: ["outgoing-document", variables.id],
      });
    },
  });
}
