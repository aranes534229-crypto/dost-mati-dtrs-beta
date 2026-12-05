import { AlertTriangle, Check, Loader2 } from "lucide-react";
import { useId } from "react";
import TrackingShare, {
  CopyButton,
} from "../../../../../../components/common/TrackingShare";
import Modal from "../../../../../../components/Modal";
import type { IncomingDocumentConflict } from "../../../../../../lib/is-incoming-document-conflict-error";
import { formatDate } from "../../../../../../utils/dateFormatter";
import type { IncomingDraft } from "../../../helpers/incoming-helpers";
import ConflictList, { countMatches } from "../ConflictList";

const primaryBtn =
  "inline-flex items-center justify-center gap-2 px-4 py-2 text-theme-sm font-medium text-white bg-primary hover:bg-primary/90 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-primary";
const secondaryBtn =
  "px-4 py-2 text-theme-sm rounded-lg border border-gray-200 bg-white text-gray-700 hover:border-secondary/40 transition disabled:opacity-50 disabled:cursor-not-allowed dark:border-white/8 dark:bg-white/3 dark:text-gray-200";
// Deliberately an outline, not a filled button: forcing must not be the eye-catching action.
const forceBtn =
  "inline-flex items-center justify-center gap-2 px-4 py-2 text-theme-sm font-medium rounded-lg border border-warning-300 bg-white text-warning-700 hover:bg-warning-50 transition whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed dark:border-warning-500/40 dark:bg-transparent dark:text-warning-400 dark:hover:bg-warning-500/10";

interface Props {
  draft: IncomingDraft;
  /** How many fields the reviewer edited (shown as a hint). */
  editedCount: number;
  isSaving: boolean;
  /** null = confirmation view; set = the document was created (success view). */
  savedCode: string | null;
  /** Client tracking link (QR + copy + download). Only set in the success view. */
  trackingUrl?: string | null;
  /** 409: same subject AND sender as existing records. Nothing was saved. */
  conflicts?: IncomingDocumentConflict[] | null;
  /** Any other save failure (network, validation, idempotency...). */
  errorMessage?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
  /** "Save anyway": re-sends the request with force = true, skipping the duplicate check. */
  onForceConfirm?: () => void;
  /** Success view: reset the wizard for another upload. */
  onSaveAnother: () => void;
  /** Success view: hide the "Upload another" button (e.g. when reviewing from the queue). */
  hideSaveAnother?: boolean;
  /** Success view: go to the incoming list. */
  onGoToIncoming: () => void;
}

function SummaryRow({
  label,
  value,
  matchCount = 0,
}: {
  label: string;
  value: string;
  /** Existing records sharing this value; shows a warning note under the row. */
  matchCount?: number;
}) {
  return (
    <div>
      <dt className="text-theme-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
        {label}
      </dt>
      <dd className="mt-0.5 line-clamp-3 break-words text-theme-sm text-gray-800 dark:text-white/90">
        {value}
      </dd>
      {matchCount > 0 && (
        <p className="mt-1 flex items-center gap-1 text-theme-xs font-medium text-warning-700 dark:text-warning-400">
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          Matches {matchCount} existing {matchCount === 1 ? "record" : "records"}
        </p>
      )}
    </div>
  );
}

export default function SaveIncomingModal({
  draft,
  editedCount,
  isSaving,
  savedCode,
  trackingUrl = null,
  conflicts = null,
  errorMessage = null,
  onCancel,
  onConfirm,
  onForceConfirm,
  onSaveAnother,
  hideSaveAnother = false,
  onGoToIncoming,
}: Props) {
  const titleId = useId();
  const descId = useId();

  const saved = savedCode !== null;
  const qrFilename = `tracking-${(savedCode ?? "document").replace(/[^\w-]+/g, "_")}.png`;
  const hasConflict = !saved && conflicts !== null && conflicts.length > 0;
  const activeMatches = hasConflict ? conflicts : [];
  const conflictCount = conflicts?.length ?? 0;

  const submit = () => {
    // Enter must never trigger the forced save: that takes an explicit click.
    if (saved || isSaving || hasConflict) return;
    onConfirm();
  };

  // Screen-reader announcement for every state change.
  const statusText = saved
    ? `Document saved. Document code ${savedCode}.`
    : hasConflict
      ? `Duplicate found. ${conflictCount} existing ${
          conflictCount === 1 ? "record matches" : "records match"
        }. Nothing was saved yet.`
      : isSaving
        ? "Saving document"
        : (errorMessage ?? "");

  const title = saved
    ? "Document saved"
    : hasConflict
      ? "Possible duplicate found"
      : "Save incoming document";

  const subtitle = saved
    ? "It is now in the Incoming list."
    : hasConflict
      ? "Nothing was saved yet."
      : "Review the details below, then confirm to save.";

  return (
    <Modal
      size="md"
      // A warning that needs a decision is an alertdialog; otherwise a plain dialog.
      role={hasConflict ? "alertdialog" : "dialog"}
      labelledBy={titleId}
      describedBy={descId}
      // After saving, closing (X / Esc / backdrop) must not leave the user on a
      // review screen for a document that already exists, so it starts a new upload.
      onClose={saved ? onSaveAnother : onCancel}
      closeDisabled={isSaving}
      onSubmit={submit}
      header={
        <div>
          <h3
            id={titleId}
            className="text-theme-lg font-semibold text-gray-800 dark:text-white/90"
          >
            {title}
          </h3>
          <p id={descId} className="text-theme-xs text-gray-500 dark:text-gray-400">
            {subtitle}
          </p>
        </div>
      }
      body={
        <div className="space-y-5">
          <div role="status" aria-live="polite" className="sr-only">
            {statusText}
          </div>

          {saved ? (
            <>
              <div className="flex flex-col items-center text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-success-50 text-success-600 dark:bg-success-500/10 dark:text-success-400">
                  <Check className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
                </span>
                <p className="mt-3 text-theme-sm font-semibold text-gray-800 dark:text-white/90">
                  Saved successfully
                </p>
                <p className="mt-1 text-theme-xs text-gray-500 dark:text-gray-400">
                  Keep this code to find or reference the document.
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 dark:border-white/8 dark:bg-white/3">
                <div className="min-w-0">
                  <p className="text-theme-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    Document code
                  </p>
                  <p className="mt-0.5 select-all break-all font-mono text-theme-lg font-semibold text-gray-800 dark:text-white/90">
                    {savedCode}
                  </p>
                </div>
                <CopyButton text={savedCode ?? ""} />
              </div>

              {trackingUrl && <TrackingShare url={trackingUrl} filename={qrFilename} />}

              <dl className="space-y-3 rounded-xl border border-gray-200 p-3 dark:border-white/8">
                <SummaryRow label="From" value={draft.documentFrom} />
                <SummaryRow label="Subject" value={draft.subject} />
              </dl>
            </>
          ) : (
            <>
              {hasConflict && conflicts && (
                <div
                  role="group"
                  aria-label="Duplicate warning"
                  className="rounded-xl border border-warning-200 bg-warning-50 p-3 dark:border-warning-500/30 dark:bg-warning-500/10"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-warning-600 dark:text-warning-400"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-theme-sm font-semibold text-gray-800 dark:text-white/90">
                        {conflictCount === 1
                          ? "1 existing document has this subject and sender"
                          : `${conflictCount} existing documents have this subject and sender`}
                      </p>
                      <p className="text-theme-xs text-gray-600 dark:text-gray-300">
                        Check the tracking {conflictCount === 1 ? "code" : "codes"} below.
                        If this is a different document, choose &ldquo;Save anyway&rdquo;.
                        Otherwise go back to review.
                      </p>
                      <ConflictList conflicts={conflicts} />
                    </div>
                  </div>
                </div>
              )}

              {!hasConflict && errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-error-200 bg-error-50 p-3 text-theme-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* A failed forced save has no conflict view to show it in, so show it here too. */}
              {hasConflict && errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-error-200 bg-error-50 p-3 text-theme-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <dl className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-white/8 dark:bg-white/3">
                <SummaryRow
                  label="From"
                  value={draft.documentFrom}
                  matchCount={countMatches(activeMatches, "document_from")}
                />
                <SummaryRow label="Recipient" value={draft.recipient} />
                <SummaryRow
                  label="Subject"
                  value={draft.subject}
                  matchCount={countMatches(activeMatches, "subject")}
                />
                <SummaryRow
                  label="Date received"
                  value={formatDate(draft.dateReceived)}
                />
                <SummaryRow label="Summary" value={draft.summary} />
                {editedCount > 0 && (
                  <p className="text-theme-xs text-secondary">
                    Includes {editedCount} reviewer {editedCount === 1 ? "edit" : "edits"}
                  </p>
                )}
              </dl>
            </>
          )}
        </div>
      }
      footer={
        saved ? (
          <>
            {!hideSaveAnother && (
              <button type="button" className={secondaryBtn} onClick={onSaveAnother}>
                Upload another
              </button>
            )}
            {/* autoFocus: the Save button that had focus is gone, so land focus here. */}
            <button
              type="button"
              className={primaryBtn}
              onClick={onGoToIncoming}
              // biome-ignore lint/a11y/noAutofocus: restores focus after the view swap
              autoFocus
            >
              Go to Incoming
            </button>
          </>
        ) : hasConflict ? (
          <>
            <button
              type="button"
              className={forceBtn}
              disabled={isSaving || !onForceConfirm}
              onClick={onForceConfirm}
            >
              {isSaving && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {isSaving ? "Saving..." : "Save anyway"}
            </button>
            {/* The safe action takes focus: forcing has to be a deliberate move. */}
            <button
              type="button"
              className={primaryBtn}
              disabled={isSaving}
              onClick={onCancel}
              // biome-ignore lint/a11y/noAutofocus: focus the safe action in a warning state
              autoFocus
            >
              Back to review
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={secondaryBtn}
              disabled={isSaving}
              onClick={onCancel}
            >
              Cancel
            </button>
            <button type="submit" className={primaryBtn} disabled={isSaving}>
              {isSaving && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {isSaving ? "Saving..." : errorMessage ? "Try again" : "Save"}
            </button>
          </>
        )
      }
    />
  );
}
