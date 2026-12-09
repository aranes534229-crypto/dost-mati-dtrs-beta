import { type ComponentProps, useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { getApiErrorMessage } from "../../../../../lib/api-error";
import {
  getOutgoingDocumentConflicts,
  isOutgoingDocumentConflictError,
  type OutgoingDocumentConflict,
} from "../../../../../lib/is-outgoing-document-conflict-error";
import { buildOutgoingDraft } from "../../helpers/outgoing-helpers";
import type { ExtractionOutcome, FieldKey } from "../../types/extraction-types";
import type SaveOutgoingModal from "../components/modal/SaveOutgoingModal";
import { useCreateOutgoingDocument } from "./api/use-create-outgoing-document";

const OUTGOING_LIST_PATH = "/outgoing";

interface Options {
  /** Only true when the wizard is on the "outgoing" direction. */
  enabled: boolean;
  file: File | null;
  outcome: ExtractionOutcome | null;
  edits: Partial<Record<FieldKey, string>>;
  /** Resets the wizard. Called when the user leaves the success state. */
  onSaved: () => void;
}

/**
 * Everything the outgoing "Save File" flow needs: final values, blockers,
 * the modal's open state, the create call (with 409 duplicate handling), and
 * the post-save success state (document code, navigation).
 */
export function useOutgoingSave({ enabled, file, outcome, edits, onSaved }: Options) {
  const navigate = useNavigate();
  const createOutgoing = useCreateOutgoingDocument();
  const [isOpen, setIsOpen] = useState(false);
  // Set once the server has created the document. Switches the modal to its success view.
  const [savedCode, setSavedCode] = useState<string | null>(null);
  // 409: an existing record has the same subject AND recipient. Nothing was saved;
  // the user decides to go back or force the save.
  const [conflicts, setConflicts] = useState<OutgoingDocumentConflict[] | null>(null);
  // Any other failure (network, validation, idempotency...).
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const draft = useMemo(
    () => (enabled && outcome ? buildOutgoingDraft(outcome.rows, edits) : null),
    [enabled, outcome, edits],
  );

  /** Reasons Save is blocked (empty = ready). */
  const issues = draft?.issues ?? [];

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
      // `isPending` guard: ignore double-submits while the request is in flight.
      if (!file || !draft || draft.issues.length > 0 || savedCode) return;
      if (createOutgoing.isPending) return;

      setErrorMessage(null);

      createOutgoing.mutate(
        {
          file,
          dto: {
            subject: draft.subject,
            to: draft.to,
            summary: draft.summary,
            date_prepared: draft.datePrepared,
            ...(force ? { force: true } : {}),
          },
        },
        {
          onSuccess: (result) => {
            setConflicts(null);
            setSavedCode(result.code);
          },
          onError: (error) => {
            // Duplicate 409: show the conflict view. Only when we actually got
            // records to show; otherwise fall through to the plain error message
            // so the user is never left on a blank warning.
            if (isOutgoingDocumentConflictError(error)) {
              const found = getOutgoingDocumentConflicts(error);
              if (found.length > 0) {
                setConflicts(found);
                return;
              }
            }

            setConflicts(null);
            setErrorMessage(
              getApiErrorMessage(error, "Could not save the document. Please try again."),
            );
          },
        },
      );
    },
    [file, draft, savedCode, createOutgoing],
  );

  const confirm = useCallback(() => submit(false), [submit]);
  /** "Save anyway": only reachable from the conflict view, by an explicit click. */
  const forceConfirm = useCallback(() => submit(true), [submit]);

  /** Leave the success state and start a fresh upload. */
  const saveAnother = useCallback(() => {
    setIsOpen(false);
    setSavedCode(null);
    clearFeedback();
    onSaved();
  }, [onSaved, clearFeedback]);

  /** Leave the success state and go to the outgoing list. */
  const goToOutgoing = useCallback(() => {
    setIsOpen(false);
    setSavedCode(null);
    clearFeedback();
    onSaved();
    navigate(OUTGOING_LIST_PATH);
  }, [onSaved, navigate, clearFeedback]);

  /** Spread onto <SaveOutgoingModal />; null while the modal should be closed. */
  const modalProps: ComponentProps<typeof SaveOutgoingModal> | null =
    isOpen && draft
      ? {
          draft,
          editedCount: Object.keys(edits).length,
          isSaving: createOutgoing.isPending,
          savedCode,
          conflicts,
          errorMessage,
          onCancel: cancel,
          onConfirm: confirm,
          onForceConfirm: forceConfirm,
          onSaveAnother: saveAnother,
          onGoToOutgoing: goToOutgoing,
        }
      : null;

  return { issues, open, modalProps };
}
