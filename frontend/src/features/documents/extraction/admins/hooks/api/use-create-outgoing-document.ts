import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminDocumentUploadService } from "../../admin-document-upload-service";
import type { CreateOutgoingDocumentInput } from "../../types/create-outgoing-document";

export function useCreateOutgoingDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateOutgoingDocumentInput) =>
      AdminDocumentUploadService.createOutgoingDocument({
        ...payload,
        idempotencyKey: crypto.randomUUID(),
      }),

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["outgoing-documents"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["document-audits"],
        }),
      ]);
    },
  });
}
