import { useCallback, useState } from "react";
import { getErrorStatus } from "../../../../../lib/api-error";
import type { ArchivedOutgoingDocumentRow } from "../types/archived-outgoing-document-row.type";
import { useDeleteOutgoingArchivedDocument } from "./api/use-delete-outgoing-archived-document";

interface Params {
  document: ArchivedOutgoingDocumentRow;
  onClose: () => void;
}

const DEFAULT_ERROR = "Failed to delete the document. Please try again.";
const STALE_ERROR =
  "This document is no longer in the archive. It may have already been restored or deleted.";

/** Minimal shape of an HTTP error (axios-style) so we don't depend on a specific client. */
interface HttpErrorLike {
  response?: {
    status?: number;
    data?: { message?: string | string[] };
  };
  message?: string;
}

function getMessage(error: unknown): string {
  const err = error as HttpErrorLike;
  const apiMessage = err?.response?.data?.message;
  if (Array.isArray(apiMessage)) return apiMessage.join(", ");
  if (typeof apiMessage === "string" && apiMessage) return apiMessage;
  return DEFAULT_ERROR;
}

export function useDeleteArchivedOutgoingDocumentModal({
  document: doc,
  onClose,
}: Params) {
  const { mutateAsync, isPending } = useDeleteOutgoingArchivedDocument();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isStale, setIsStale] = useState(false);

  const handleDelete = useCallback(
    async (event?: { preventDefault?: () => void }) => {
      event?.preventDefault?.();
      if (isPending || isStale) return;

      setErrorMessage(null);

      try {
        await mutateAsync(doc.id);
        onClose();
      } catch (error) {
        const status = getErrorStatus(error);

        // 404 / 409: the document is gone or was already restored, so retrying won't help.
        if (status === 404 || status === 409) {
          setIsStale(true);
          setErrorMessage(STALE_ERROR);
          return;
        }

        setErrorMessage(getMessage(error));
      }
    },
    [doc.id, isPending, isStale, mutateAsync, onClose],
  );

  return {
    isDeleting: isPending,
    errorMessage,
    isStale,
    handleDelete,
  };
}
