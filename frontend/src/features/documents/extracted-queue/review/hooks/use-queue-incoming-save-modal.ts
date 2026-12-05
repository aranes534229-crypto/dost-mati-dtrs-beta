import { type ComponentProps, useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { getApiErrorMessage } from "../../../../../lib/api-error";
import {
  getIncomingDocumentConflicts,
  type IncomingDocumentConflict,
  isIncomingDocumentConflictError,
} from "../../../../../lib/is-incoming-document-conflict-error";
import type SaveIncomingModal from "../../../extraction/admins/components/modal/SaveIncomingModal";
import { buildIncomingDraft } from "../../../extraction/helpers/incoming-helpers";
import type {
  ExtractionOutcome,
  FieldKey,
} from "../../../extraction/types/extraction-types";
import { useCreateIncomingFromQueue } from "./api/use-create-incoming-from-queue";

const QUEUE_PATH = "/extracted-queues";
const INCOMING_LIST_PATH = "/incoming";

interface Options {
  /** Id of the extracted-queue item being reviewed. */
  queueId: string;
  outcome: ExtractionOutcome | null;
  edits: Partial<Record<FieldKey, string>>;
}

/**
 * The queue-review "Save" flow: builds the final values from the extraction + edits,
 * creates the incoming document from the queue item (which also approves it
 * server-side), and drives the modal's confirmation -> conflict -> success states.
 */
export function useQueueIncomingSaveModal({ queueId, outcome, edits }: Options) {
  const navigate = useNavigate();
  const createFromQueue = useCreateIncomingFromQueue();
  const [isOpen, setIsOpen] = useState(false);
  // Set once the server has created the document. Switches the modal to its success view.
  const [savedCode, setSavedCode] = useState<string | null>(null);
  // 409: an existing record has the same subject AND document_from. Nothing was saved
  // (the queue item is still pending); the user decides to go back or force the save.
  const [conflicts, setConflicts] = useState<IncomingDocumentConflict[] | null>(null);
  // Any other failure (network, validation, idempotency...).
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const draft = useMemo(
    () => (outcome ? buildIncomingDraft(outcome.rows, edits) : null),
    [outcome, edits],
  );

  const clearFeedback = useCallback(() => {
    setConflicts(null);
    setErrorMessage(null);
  }, []);

  const open = useCallback(() => {
    if (draft && draft.issues.length === 0) {
      clearFeedback();
      setIsOpen(true);
    }
  }, [draft, clearFeedback]);

  /** Dismiss before saving (also "Back to review"): keeps the review step intact. */
  const cancel = useCallback(() => {
    setIsOpen(false);
    clearFeedback();
  }, [clearFeedback]);

  const submit = useCallback(
    (force: boolean) => {
      // `savedCode` guard: the document already exists, never create it twice.
      if (!draft || draft.issues.length > 0 || savedCode) return;

      setErrorMessage(null);

      createFromQueue.mutate(
        {
          queueId,
          dto: {
            subject: draft.subject,
            document_from: draft.documentFrom,
            recipient: draft.recipient,
            date_received: draft.dateReceived,
            summary: draft.summary,
            ...(force ? { force: true } : {}),
          },
        },
        {
          // The mutation hook toasts on success and invalidates the lists.
          onSuccess: (result) => {
            setConflicts(null);
            setSavedCode(result.code);
          },
          onError: (error) => {
            // Duplicate 409: show the conflict view. Only when we actually got
            // records to show; otherwise fall through to the plain error message
            // so the user is never left on a blank warning.
            if (isIncomingDocumentConflictError(error)) {
              const found = getIncomingDocumentConflicts(error);
              if (found.length > 0) {
                setConflicts(found);
                return;
              }
            }

            // A failed forced save keeps the conflict view so the user can retry
            // "Save anyway" or go back; the modal shows the error inside it.
            if (!force) setConflicts(null);
            setErrorMessage(
              getApiErrorMessage(error, "Failed to create incoming document."),
            );
          },
        },
      );
    },
    [draft, savedCode, queueId, createFromQueue.mutate],
  );

  const confirm = useCallback(() => submit(false), [submit]);
  /** "Save anyway": only reachable from the conflict view, by an explicit click. */
  const forceConfirm = useCallback(() => submit(true), [submit]);

  /** The queue item is approved, so leave the review page. */
  const goToQueue = useCallback(() => {
    setIsOpen(false);
    clearFeedback();
    navigate(QUEUE_PATH, { replace: true });
  }, [navigate, clearFeedback]);

  const goToIncoming = useCallback(() => {
    setIsOpen(false);
    clearFeedback();
    navigate(INCOMING_LIST_PATH);
  }, [navigate, clearFeedback]);

  /** Spread onto <SaveIncomingModal />; null while the modal should be closed. */
  const modalProps: ComponentProps<typeof SaveIncomingModal> | null =
    isOpen && draft
      ? {
          draft,
          editedCount: Object.keys(edits).length,
          isSaving: createFromQueue.isPending,
          savedCode,
          conflicts,
          errorMessage,
          onCancel: cancel,
          onConfirm: confirm,
          onForceConfirm: forceConfirm,
          // Modal is shared with the upload wizard and is left unchanged. There is no
          // "upload another" here: the queue item is approved, so this returns to the queue.
          onSaveAnother: goToQueue,
          onGoToIncoming: goToIncoming,
          hideSaveAnother: true,
        }
      : null;

  return { open, modalProps };
}
