import { useMutation } from "@tanstack/react-query";
import { DocumentTrackingTokenCreationService } from "../../service/document-tracking-token-creation.service";

export function useCreateDocumentTrackingToken() {
  return useMutation({
    mutationFn: (documentFileId: string) =>
      DocumentTrackingTokenCreationService.create(documentFileId),
  });
}
