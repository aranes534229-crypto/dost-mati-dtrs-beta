import { type ComponentProps, useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { getApiErrorMessage } from "../../../../../lib/api-error";
import {
  getIncomingDocumentConflicts,
  type IncomingDocumentConflict,
  isIncomingDocumentConflictError,
} from "../../../../../lib/is-incoming-document-conflict-error";
import { buildTrackingUrl } from "../../../../../lib/tracking-url";
import { buildIncomingDraft } from "../../helpers/incoming-helpers";
import type { ExtractionOutcome, FieldKey } from "../../types/extraction-types";
import type SaveIncomingModal from "../components/modal/SaveIncomingModal";
import { useCreateIncomingDocument } from "./api/use-create-incoming-document";

const INCOMING_LIST_PATH = "/incoming";

interface Options {
  /** Only true when the wizard is on the "incoming" direction. */
  enabled: boolean;
  file: File | null;
  outcome: ExtractionOutcome | null;
  edits: Partial<Record<FieldKey, string>>;
  /** Resets the wizard. Called when the user leaves the success state. */
  onSaved: () => void;
}

/**
 * Everything the incoming "Save File" flow needs: final values, blockers,
 * the modal's open state, the create call (with 409 conflict handling), and
 * the post-save success state (document code, client tracking link, navigation).
 */
export function useIncomingSave({ enabled, file, outcome, edits, onSaved }: Options) {
  const navigate = useNavigate();
  const createIncoming = useCreateIncomingDocument();
  const [isOpen, setIsOpen] = useState(false);
  // Set once the server has created the document. Switches the modal to its success view.
  const [savedCode, setSavedCode] = useState<string | null>(null);
  // Raw tracking token from the create response. The server keeps only its hash,
  // so this is the one chance to show it. Cleared together with savedCode.
  const [trackingToken, setTrackingToken] = useState<string | null>(null);
  // 409: an existing record has the same subject AND document_from. Nothing was saved;
  // the user decides to go back or force the save.
  const [conflicts, setConflicts] = useState<IncomingDocumentConflict[] | null>(null);
  // Any other failure (network, validation, idempotency...).
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const draft = useMemo(
    () => (enabled && outcome ? buildIncomingDraft(outcome.rows, edits) : null),
    [enabled, outcome, edits],
  );

  /** Reasons Save is blocked (empty = ready). */
  const issues = draft?.issues ?? [];

  const trackingUrl = useMemo(
    () => (trackingToken ? buildTrackingUrl(trackingToken) : null),
    [trackingToken],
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
      if (!file || !draft || draft.issues.length > 0 || savedCode) return;

      setErrorMessage(null);

      createIncoming.mutate(
        {
          file,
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
          onSuccess: (result) => {
            setConflicts(null);
            setSavedCode(result.code);
            setTrackingToken(result.trackingToken);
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

            setConflicts(null);
            setErrorMessage(
              getApiErrorMessage(error, "Could not save the document. Please try again."),
            );
          },
        },
      );
    },
    [file, draft, savedCode, createIncoming],
  );

  const confirm = useCallback(() => submit(false), [submit]);
  /** "Save anyway": only reachable from the conflict view, by an explicit click. */
  const forceConfirm = useCallback(() => submit(true), [submit]);

  /** Leave the success state and start a fresh upload. */
  const saveAnother = useCallback(() => {
    setIsOpen(false);
    setSavedCode(null);
    setTrackingToken(null);
    clearFeedback();
    onSaved();
  }, [onSaved, clearFeedback]);

  /** Leave the success state and go to the incoming list. */
  const goToIncoming = useCallback(() => {
    setIsOpen(false);
    setSavedCode(null);
    setTrackingToken(null);
    clearFeedback();
    onSaved();
    navigate(INCOMING_LIST_PATH);
  }, [onSaved, navigate, clearFeedback]);

  /** Spread onto <SaveIncomingModal />; null while the modal should be closed. */
  const modalProps: ComponentProps<typeof SaveIncomingModal> | null =
    isOpen && draft
      ? {
          draft,
          editedCount: Object.keys(edits).length,
          isSaving: createIncoming.isPending,
          savedCode,
          trackingUrl,
          conflicts,
          errorMessage,
          onCancel: cancel,
          onConfirm: confirm,
          onForceConfirm: forceConfirm,
          onSaveAnother: saveAnother,
          onGoToIncoming: goToIncoming,
        }
      : null;

  return { issues, open, modalProps };
}
