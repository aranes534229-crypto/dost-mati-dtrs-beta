import { useCallback, useState } from "react";
import { useParams } from "react-router";
import { toast } from "sonner";
import { getApiErrorMessage, getErrorStatus } from "../../../../../lib/api-error";
import type { OutgoingDocumentStatus } from "../../list/types/outgoing-document.type";
import {
  type OutgoingWorkflowTransition,
  WORKFLOW_STEPS,
  WORKFLOW_TRANSITIONS,
} from "../constants";
import type { OutgoingCompletionDetails } from "../types/outgoing-completion-detials.type";
import type { OutgoingDocumentFileState } from "../types/outgoing-document-file.state.type";
import { useOutgoingDocumentDetails } from "./api/use-outgoing-document-details";
import { useOutgoingDocumentFile } from "./api/use-outgoing-document-file";
import { useUpdateOutgoingDocumentStatus } from "./api/use-update-outgoing-document-status";
import { useArchiveOutgoingDocumentModal } from "./user-archive-outgoing-document.modal";

/** Characters that aren't allowed in file names on common OSes. */
const INVALID_FILE_NAME_CHARS = /[\\/:*?"<>|]+/g;

const UPDATE_FALLBACK_MESSAGE = "Couldn't update the status. Try again.";

/** Only documents in this status can be archived (mirrors the backend rule). */
const ARCHIVABLE_STATUS = "completed"; // adjust to match your OutgoingDocumentStatus value
const NOT_ARCHIVABLE_REASON = "Only completed documents can be archived.";

/**
 * The step the user agreed to when they opened the dialog. Captured at open
 * time so a background refetch (someone else moved the document) can never
 * change what the confirm button does while the dialog is on screen.
 */
export interface PendingTransition {
  transition: OutgoingWorkflowTransition;
  from: OutgoingDocumentStatus;
}

export function useOutgoingDocumentDetailsPage() {
  const { id = "" } = useParams<{ id: string }>();
  const { data: doc, isLoading, isError, refetch } = useOutgoingDocumentDetails(id);

  const {
    mutate,
    reset,
    isPending,
    isError: isUpdateError,
    error,
  } = useUpdateOutgoingDocumentStatus();

  // Fetched in parallel with the details (same id), so the PDF doesn't wait for them.
  const fileQuery = useOutgoingDocumentFile({ id, enabled: Boolean(id) });
  const { refetch: refetchFile } = fileQuery;

  const retryFile = useCallback(() => {
    void refetchFile();
  }, [refetchFile]);

  const file: OutgoingDocumentFileState = {
    blob: fileQuery.data,
    isLoading: fileQuery.isLoading,
    isError: fileQuery.isError,
    retry: retryFile,
  };

  // The details response carries no file name, so derive one from the tracking code.
  const fileName = doc
    ? `${doc.code.replace(INVALID_FILE_NAME_CHARS, "-")}.pdf`
    : undefined;

  const [pending, setPending] = useState<PendingTransition | null>(null);

  const isArchived = !!doc?.archived_at;
  // Archived documents are not moved through the workflow.
  const transition =
    doc && !isArchived ? (WORKFLOW_TRANSITIONS[doc.status] ?? null) : null;

  const openConfirm = useCallback(() => {
    if (!doc || !transition) return;
    reset(); // drop any error left over from a previous attempt
    setPending({ transition, from: doc.status });
  }, [doc, transition, reset]);

  // Can't be dismissed mid-request, so the user can't lose track of it.
  const closeConfirm = useCallback(() => {
    if (!isPending) setPending(null);
  }, [isPending]);

  /**
   * `details` is only passed for the step that needs it (completing the
   * document). The modal validates it before calling; the server validates again.
   */
  const confirmTransition = useCallback(
    (details?: OutgoingCompletionDetails) => {
      if (!pending || !doc) return;

      const { transition: target } = pending;
      const trackingNo = doc.code;
      const targetLabel =
        WORKFLOW_STEPS.find((step) => step.status === target.to)?.label ?? target.to;

      mutate(
        { id, status: target.to, ...details },
        {
          onSuccess: () => {
            setPending(null);
            toast.success(`${trackingNo} is now ${targetLabel}.`);
          },
          onError: (err) => {
            // 400/409 can mean the status changed under us (already set,
            // invalid step, already completed). Refresh the page behind the
            // dialog; the dialog keeps showing the server's message. A plain
            // validation 400 triggers a harmless extra refetch.
            const status = getErrorStatus(err);
            if (status === 400 || status === 409) void refetch();
          },
        },
      );
    },
    [pending, doc, id, mutate, refetch],
  );

  const retry = useCallback(() => {
    void refetch();
  }, [refetch]);

  // ── Archive ─────────────────────────────────────────────────────────
  const archive = useArchiveOutgoingDocumentModal({ id, trackingNo: doc?.code });

  const canArchive = !!doc && !isArchived;
  const archiveDisabledReason =
    doc && doc.status !== ARCHIVABLE_STATUS ? NOT_ARCHIVABLE_REASON : undefined;

  return {
    doc,
    trackingNo: doc?.code,
    file,
    fileName,
    isLoading,
    isError,
    retry,
    isArchived,
    transition,
    confirmModal: {
      pending,
      open: openConfirm,
      close: closeConfirm,
      confirm: confirmTransition,
      isPending,
      errorMessage: isUpdateError
        ? getApiErrorMessage(error, UPDATE_FALLBACK_MESSAGE)
        : null,
    },
    archiveModal: {
      ...archive,
      canArchive,
      disabledReason: archiveDisabledReason,
    },
  };
}
