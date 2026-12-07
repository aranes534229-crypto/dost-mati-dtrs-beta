import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import {
  getApiErrorMessage,
  getErrorStatus,
  isNetworkError,
} from "../../../../../lib/api-error";
import type { ArchivedIncomingDocumentRow } from "../types/archived-incoming-document-row.type";
import { useRestoreIncomingDocument } from "./api/use-restore-incoming-document";

const FALLBACK_ERROR =
  "Something went wrong while restoring the document. Please try again.";
const NETWORK_ERROR = "Unable to reach the server. Check your connection and try again.";

/** 404 = document gone, 409 = no longer archived. Either way the list is out of date. */
const STALE_STATUSES = [404, 409];

interface UseRestoreArchivedIncomingDocumentModalArgs {
  document: ArchivedIncomingDocumentRow;
  onClose: () => void;
}

export function useRestoreArchivedIncomingDocumentModal({
  document,
  onClose,
}: UseRestoreArchivedIncomingDocumentModalArgs) {
  const queryClient = useQueryClient();
  const { mutate, isPending, isError, error } = useRestoreIncomingDocument();

  const status = isError ? getErrorStatus(error) : undefined;
  const isStale = status !== undefined && STALE_STATUSES.includes(status);

  const errorMessage = !isError
    ? null
    : isNetworkError(error)
      ? NETWORK_ERROR
      : getApiErrorMessage(error, FALLBACK_ERROR);

  const handleRestore = useCallback(() => {
    if (isPending || isStale) return;

    // A new `mutate` call clears the previous error, so retrying hides the old message.
    mutate(document.id, {
      onSuccess: onClose,
      onError: (err) => {
        const errStatus = getErrorStatus(err);
        if (errStatus !== undefined && STALE_STATUSES.includes(errStatus)) {
          // Refresh the list so the stale row disappears behind the modal.
          queryClient.invalidateQueries({
            queryKey: ["archived-incoming-documents"],
          });
        }
      },
    });
  }, [isPending, isStale, mutate, document.id, onClose, queryClient]);

  return {
    isRestoring: isPending,
    errorMessage,
    isStale,
    handleRestore,
  };
}
