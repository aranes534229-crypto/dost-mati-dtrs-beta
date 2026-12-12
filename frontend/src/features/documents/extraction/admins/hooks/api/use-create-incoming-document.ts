import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminDocumentUploadService } from "../../admin-document-upload-service";
import type { CreateIncomingDocumentInput } from "../../types/create-incoming-document";

export function useCreateIncomingDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateIncomingDocumentInput) =>
      AdminDocumentUploadService.createIncomingDocument({
        ...payload,
        idempotencyKey: crypto.randomUUID(),
      }),

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["incoming-documents"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["document-audits"],
        }),
      ]);
    },
  });
}
