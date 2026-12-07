import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { getErrorStatus } from "../../../../../lib/api-error";
import type { ArchivedIncomingDocumentRow } from "../types/archived-incoming-document-row.type";
import { useDeleteIncomingDocument } from "./api/use-delete-incoming-document";

/** 404 = document already gone, 409 = no longer archived. Either way the list is out of date. */
const STALE_STATUSES = [404, 409];

const normalize = (value: string) => value.trim().toLowerCase();

interface UseDeleteArchivedIncomingDocumentModalArgs {
  document: ArchivedIncomingDocumentRow;
  onClose: () => void;
}

export function useDeleteArchivedIncomingDocumentModal({
  document,
  onClose,
}: UseDeleteArchivedIncomingDocumentModalArgs) {
  const queryClient = useQueryClient();
  const { mutate, isPending } = useDeleteIncomingDocument();
  const [confirmText, setConfirmText] = useState("");

  const isConfirmed = normalize(confirmText) === normalize(document.trackingNo);

  const handleDelete = useCallback(() => {
    if (isPending || !isConfirmed) return;

    // The mutation hook already toasts on success and failure.
    mutate(document.id, {
      onSuccess: onClose,
      onError: (err) => {
        const status = getErrorStatus(err);
        if (status !== undefined && STALE_STATUSES.includes(status)) {
          // Nothing left to retry: refresh the list and dismiss the modal.
          queryClient.invalidateQueries({
            queryKey: ["archived-incoming-documents"],
          });
          onClose();
        }
      },
    });
  }, [isPending, isConfirmed, mutate, document.id, onClose, queryClient]);

  return {
    isDeleting: isPending,
    confirmText,
    setConfirmText,
    isConfirmed,
    handleDelete,
  };
}
