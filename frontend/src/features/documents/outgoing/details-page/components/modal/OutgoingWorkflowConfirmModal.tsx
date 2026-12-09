import { AlertTriangle, ArrowRight, Check, Loader2, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import DatePicker from "../../../../../../components/form/date-picker"; // adjust path
import Input from "../../../../../../components/form/input/InputField";
import Modal from "../../../../../../components/Modal";
import StatusBadge, {
  OUTGOING_STATUS_BADGE,
} from "../../../../../../components/ui/badge/StatusBadge";
import type { OutgoingDocumentStatus } from "../../../list/types/outgoing-document.type";
import type { OutgoingWorkflowTransition } from "../../constants";
import type { OutgoingCompletionDetails } from "../../types/outgoing-completion-detials.type";

interface OutgoingWorkflowConfirmModalProps {
  transition: OutgoingWorkflowTransition;
  /** Status the document had when the dialog was opened. */
  fromStatus: OutgoingDocumentStatus;
  trackingNo: string;
  subject: string;
  recipient: string;
  isPending: boolean;
  errorMessage: string | null;
  /** `details` is passed only for the step that collects them (completing). */
  onConfirm: (details?: OutgoingCompletionDetails) => void;
  onClose: () => void;
}

interface TransitionCopy {
  /** Short consequences, shown under "What happens". */
  effects: string[];
  /** Emphasised callout for steps that can't be followed by anything else. */
  warning?: string;
  /**
   * Where focus starts. "field" = first input (steps with a form);
   * "cancel" = terminal steps without a form, so Enter can't complete by accident.
   */
  initialFocus: "confirm" | "cancel" | "field";
  tone: "primary" | "warning";
  /** Step needs Received by + Date received (the backend requires both). */
  collectsReceipt?: boolean;
}

/**
 * Per-step content, keyed by the status the document is moving TO. Edit the
 * wording to match your office's terms. Statuses without an entry fall back
 * to DEFAULT_COPY, so a new workflow step still renders a sensible dialog.
 */
const TRANSITION_COPY: Partial<Record<OutgoingDocumentStatus, TransitionCopy>> = {
  released: {
    effects: [
      "The document is recorded as released.",
      "It can't be moved back to For release.",
      "Next step: mark it Completed once the release is confirmed.",
    ],
    initialFocus: "confirm",
    tone: "primary",
  },
  completed: {
    effects: [
      "The receipt details you enter are saved with the record.",
      "Do this only after the release has been confirmed.",
    ],
    warning: "This is the final step. A completed document can't change status again.",
    initialFocus: "field",
    tone: "warning",
    collectsReceipt: true,
  },
};

const DEFAULT_COPY: TransitionCopy = {
  effects: ["This change moves the document forward and can't be undone."],
  initialFocus: "confirm",
  tone: "primary",
};

const TONE_ICON_CLASS: Record<TransitionCopy["tone"], string> = {
  primary: "bg-primary/10 text-primary dark:bg-white/10 dark:text-secondary",
  warning: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400",
};

/**
 * flatpickr finds its input with `#id`, so this must be a plain, stable id.
 * (React's useId() returns ":r1:", which isn't a valid selector.)
 */
const DATE_RECEIVED_ID = "outgoing-date-received";

const FIELD_LABEL_CLASS =
  "mb-1 block text-theme-xs font-medium text-gray-600 dark:text-gray-400";

const RECEIVED_BY_MAX_LENGTH = 255;

interface ReceiptErrors {
  received_by?: string;
  date_received?: string;
}

/** Today as "YYYY-MM-DD" in the user's local time (toISOString would use UTC). */
function toLocalIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function validateReceipt(receivedBy: string, dateReceived: string): ReceiptErrors {
  const errors: ReceiptErrors = {};

  if (!receivedBy.trim()) {
    errors.received_by = "Enter who received the document.";
  } else if (receivedBy.trim().length > RECEIVED_BY_MAX_LENGTH) {
    errors.received_by = `Keep this under ${RECEIVED_BY_MAX_LENGTH} characters.`;
  }

  if (!dateReceived) {
    errors.date_received = "Select the date it was received.";
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(dateReceived)) {
    errors.date_received = "Use a valid date.";
  } else if (dateReceived > toLocalIsoDate(new Date())) {
    // Remove this branch if office staff may pre-record future receipts.
    errors.date_received = "The date received can't be in the future.";
  }

  return errors;
}

/**
 * Confirmation for a forward-only status change, built on the shared Modal
 * shell. It restates what the user is about to do (document, recipient,
 * from -> to), explains the consequence, and keeps server errors inside the
 * dialog so the user can read them and retry without losing context.
 *
 * The step that completes a document also collects Received by / Date
 * received, validated here before the request and again by the backend.
 *
 * Close paths are blocked while the request is in flight (Modal's
 * `closeDisabled`), and the backdrop never closes it, so the user has to pick
 * one of the two buttons.
 */
export default function OutgoingWorkflowConfirmModal({
  transition,
  fromStatus,
  trackingNo,
  subject,
  recipient,
  isPending,
  errorMessage,
  onConfirm,
  onClose,
}: OutgoingWorkflowConfirmModalProps) {
  const titleId = useId();
  const descriptionId = useId();
  const receivedByInputId = useId();
  const dateErrorId = useId();

  const confirmRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const receivedByRef = useRef<HTMLInputElement>(null);

  const copy = TRANSITION_COPY[transition.to] ?? DEFAULT_COPY;
  const needsReceipt = copy.collectsReceipt === true;
  const Icon = transition.icon;

  const [receivedBy, setReceivedBy] = useState("");
  const [dateReceived, setDateReceived] = useState("");
  // Field errors stay hidden until the first submit attempt, then update live.
  const [submitted, setSubmitted] = useState(false);

  const errors = needsReceipt ? validateReceipt(receivedBy, dateReceived) : {};
  const visibleErrors = submitted ? errors : {};

  // The shell has no initial-focus handling, so place focus inside the dialog.
  // Runs once, on mount.
  useEffect(() => {
    const target =
      copy.initialFocus === "field"
        ? receivedByRef
        : copy.initialFocus === "cancel"
          ? cancelRef
          : confirmRef;
    target.current?.focus();
  }, [copy.initialFocus]);

  const handleSubmit = () => {
    if (!needsReceipt) {
      onConfirm();
      return;
    }

    setSubmitted(true);

    if (errors.received_by) {
      receivedByRef.current?.focus();
      return;
    }
    if (errors.date_received) {
      document.getElementById(DATE_RECEIVED_ID)?.focus();
      return;
    }

    onConfirm({
      received_by: receivedBy.trim(),
      date_received: dateReceived,
    });
  };

  return (
    <Modal
      // A dialog with inputs is a regular dialog; alertdialog is for plain confirmations.
      role={needsReceipt ? "dialog" : "alertdialog"}
      labelledBy={titleId}
      describedBy={descriptionId}
      size="md"
      backdropCloses={false}
      closeDisabled={isPending}
      onClose={onClose}
      onSubmit={handleSubmit}
      header={
        <>
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${TONE_ICON_CLASS[copy.tone]}`}
            >
              <Icon className="h-4.5 w-4.5" />
            </span>
            <h2
              id={titleId}
              className="text-base font-semibold text-gray-800 dark:text-white/90"
            >
              {transition.confirmTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            aria-label="Close"
            className="ml-3 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-white/5 dark:hover:text-gray-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </>
      }
      body={
        <div className="space-y-4">
          <p
            id={descriptionId}
            className="text-theme-sm text-gray-600 dark:text-gray-300"
          >
            {transition.confirmDescription}
          </p>

          {/* Restates the request: which document, to whom, and the change. */}
          <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-white/8 dark:bg-white/3">
            <dl className="space-y-2 text-theme-sm">
              <div className="flex gap-3">
                <dt className="w-20 shrink-0 text-gray-500 dark:text-gray-400">
                  Document
                </dt>
                <dd className="min-w-0 break-all font-medium text-primary dark:text-secondary">
                  {trackingNo}
                </dd>
              </div>
              <div className="flex gap-3">
                <dt className="w-20 shrink-0 text-gray-500 dark:text-gray-400">
                  Subject
                </dt>
                <dd
                  title={subject}
                  className="line-clamp-2 min-w-0 wrap-break-word text-gray-800 dark:text-white/90"
                >
                  {subject}
                </dd>
              </div>
              <div className="flex gap-3">
                <dt className="w-20 shrink-0 text-gray-500 dark:text-gray-400">To</dt>
                <dd className="min-w-0 wrap-break-word text-gray-800 dark:text-white/90">
                  {recipient || "—"}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-2 border-t border-gray-200 pt-3 dark:border-white/8">
              <span className="sr-only">Status change:</span>
              <StatusBadge config={OUTGOING_STATUS_BADGE[fromStatus]} />
              <ArrowRight
                className="h-4 w-4 text-gray-400 dark:text-gray-500"
                aria-hidden="true"
              />
              <StatusBadge config={OUTGOING_STATUS_BADGE[transition.to]} />
            </div>
          </div>

          {needsReceipt && (
            <div className="space-y-3">
              <h3 className="text-theme-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Receipt details
              </h3>

              <Input
                ref={receivedByRef}
                id={receivedByInputId}
                size="md"
                label="Received by"
                labelRequired
                placeholder="Full name of the person who received it"
                value={receivedBy}
                onChange={(event) => setReceivedBy(event.target.value)}
                error={visibleErrors.received_by}
                maxLength={RECEIVED_BY_MAX_LENGTH}
                autoComplete="off"
                disabled={isPending}
                required
              />

              <div>
                {/* DatePicker's own label is omitted so this one matches Input's. */}
                <label htmlFor={DATE_RECEIVED_ID} className={FIELD_LABEL_CLASS}>
                  Date received <span className="text-danger">*</span>
                </label>
                <DatePicker
                  id={DATE_RECEIVED_ID}
                  value={dateReceived}
                  onChange={(_dates, dateStr) => setDateReceived(dateStr)}
                  placeholder="Select date"
                  // The calendar renders on <body> so the modal's scroll area can't clip it.
                  appendToBody
                  disabled={isPending}
                />
                {visibleErrors.date_received && (
                  <p id={dateErrorId} className="mt-1 text-theme-xs text-danger">
                    {visibleErrors.date_received}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-theme-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              What happens
            </h3>
            <ul className="space-y-1.5">
              {copy.effects.map((effect) => (
                <li
                  key={effect}
                  className="flex items-start gap-2 text-theme-sm text-gray-600 dark:text-gray-300"
                >
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-gray-400 dark:text-gray-500"
                    aria-hidden="true"
                  />
                  <span>{effect}</span>
                </li>
              ))}
            </ul>
          </div>

          {copy.warning && (
            <div className="flex items-start gap-2 rounded-lg border border-warning-200 bg-warning-50 px-3 py-2 text-theme-sm text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-400">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{copy.warning}</p>
            </div>
          )}

          {errorMessage && (
            <p
              role="alert"
              className="rounded-lg border border-error-200 bg-error-50 px-3 py-2 text-theme-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400"
            >
              {errorMessage}
            </p>
          )}

          {/* Announces progress to screen readers; the button label covers sighted users. */}
          <p role="status" className="sr-only">
            {isPending ? "Updating status…" : ""}
          </p>
        </div>
      }
      footer={
        <>
          <button
            ref={cancelRef}
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-theme-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-transparent dark:text-gray-300 dark:hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            ref={confirmRef}
            type="submit"
            disabled={isPending}
            aria-busy={isPending}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-theme-sm font-medium text-white transition-colors hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isPending ? transition.pendingLabel : transition.confirmLabel}
          </button>
        </>
      }
    />
  );
}
