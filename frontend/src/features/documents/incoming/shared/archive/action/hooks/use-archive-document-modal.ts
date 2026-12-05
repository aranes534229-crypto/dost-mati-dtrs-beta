import { useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { useState } from "react";
import { toast } from "sonner";
import { getApiErrorMessage, isNetworkError } from "../../../../../../../lib/api-error";
import { useArchiveIncomingDocument } from "./api/use-archive-incoming-document";

interface Options {
  incomingDocumentId: string;
  /** Called after the document is archived (or found to already be gone). */
  onArchived: () => void;
}

/** Backend codes meaning "this document is no longer active" — the goal is already met. */
const ALREADY_GONE_CODES = new Set([
  "INCOMING_DOCUMENT_NOT_FOUND",
  "INCOMING_DOCUMENT_ALREADY_ARCHIVED",
]);

function getErrorCode(error: unknown): string | undefined {
  if (!axios.isAxiosError<{ code?: string }>(error)) return undefined;
  return error.response?.data?.code;
}

export function useArchiveDocumentModal({ incomingDocumentId, onArchived }: Options) {
  const queryClient = useQueryClient();
  const archive = useArchiveIncomingDocument();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const submit = async () => {
    if (archive.isPending) return;
    setSubmitError(null);

    try {
      await archive.mutateAsync(incomingDocumentId);
      onArchived();
    } catch (error) {
      const code = getErrorCode(error);

      // Someone else archived/removed it first. Sync the list and move on.
      if (code && ALREADY_GONE_CODES.has(code)) {
        await queryClient.invalidateQueries({ queryKey: ["incoming-documents"] });
        toast.info(
          code === "INCOMING_DOCUMENT_ALREADY_ARCHIVED"
            ? "This document was already archived."
            : "This document no longer exists.",
        );
        onArchived();
        return;
      }

      setSubmitError(
        isNetworkError(error)
          ? "Can't reach the server. Check your connection and try again."
          : getApiErrorMessage(
              error,
              "Couldn't archive this document. Please try again.",
            ),
      );
    }
  };

  return {
    submit,
    isSubmitting: archive.isPending,
    submitError,
    dismissSubmitError: () => setSubmitError(null),
  };
}
