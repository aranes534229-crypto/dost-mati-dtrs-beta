import { AlertCircle, Archive, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import Modal from "../../../../../../../components/Modal";
import { useArchiveDocumentModal } from "../hooks/use-archive-document-modal";

interface ArchiveDocumentModalProps {
  /** Mount only while open; state resets on every open. */
  incomingDocumentId: string;
  trackingNo: string;
  subject?: string;
  onClose: () => void;
  /** Fired after a successful archive (also when it was already archived). */
  onArchived: () => void;
}

const fieldFocus =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40";

export default function ArchiveDocumentModal({
  incomingDocumentId,
  trackingNo,
  subject,
  onClose,
  onArchived,
}: ArchiveDocumentModalProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const descriptionId = `${baseId}-description`;

  const { submit, isSubmitting, submitError, dismissSubmitError } =
    useArchiveDocumentModal({ incomingDocumentId, onArchived });

  const cancelRef = useRef<HTMLButtonElement>(null);
  const errorBannerRef = useRef<HTMLDivElement>(null);

  // Destructive action: start focus on Cancel so a stray Enter can't archive.
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  useEffect(() => {
    if (submitError) {
      errorBannerRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [submitError]);

  return (
    <Modal
      role="alertdialog"
      labelledBy={titleId}
      describedBy={descriptionId}
      size="sm"
      onClose={onClose}
      onSubmit={submit}
      closeDisabled={isSubmitting}
      header={
        <>
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-theme-sm font-semibold text-gray-800 dark:text-white/90"
            >
              Archive document
            </h2>
            <p className="text-theme-xs text-gray-400 dark:text-gray-500 mt-0.5 truncate">
              <span className="font-medium text-primary dark:text-secondary">
                {trackingNo}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className={`p-1.5 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-white/5 dark:hover:text-gray-200 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${fieldFocus}`}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </>
      }
      body={
        <div className="space-y-4">
          {submitError && (
            <div
              ref={errorBannerRef}
              role="alert"
              className="flex items-start gap-3 rounded-lg border border-error-200 bg-error-50 px-4 py-3 dark:border-error-500/30 dark:bg-error-500/10"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-error-500"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="text-theme-sm font-medium text-error-700 dark:text-error-400">
                  Couldn't archive the document
                </p>
                <p className="mt-0.5 text-theme-xs text-error-600 dark:text-error-400/90">
                  {submitError}
                </p>
              </div>
              <button
                type="button"
                onClick={dismissSubmitError}
                aria-label="Dismiss error"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-error-500 transition hover:bg-error-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-error-500/40 dark:hover:bg-error-500/20"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-error-50 text-error-500 dark:bg-error-500/10">
              <Archive className="h-4 w-4" aria-hidden="true" />
            </span>
            <div id={descriptionId} className="min-w-0 space-y-1">
              <p className="text-theme-sm text-gray-700 dark:text-gray-200">
                Are you sure you want to archive this document?
              </p>
              <p className="text-theme-xs text-gray-400 dark:text-gray-500">
                It will no longer appear in the incoming documents list.
              </p>
            </div>
          </div>

          {subject && (
            <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 dark:border-white/8 dark:bg-white/3">
              <p className="text-theme-xs text-gray-400 dark:text-gray-500">Subject</p>
              <p className="mt-0.5 line-clamp-2 text-theme-sm font-medium text-gray-700 wrap-break-word dark:text-gray-200">
                {subject}
              </p>
            </div>
          )}
        </div>
      }
      footer={
        <>
          <button
            ref={cancelRef}
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className={`px-4 py-2 text-theme-sm text-gray-500 hover:text-gray-700 border border-gray-200 rounded-lg hover:border-gray-300 dark:border-white/8 dark:text-gray-400 dark:hover:text-gray-200 transition-colors disabled:opacity-50 ${fieldFocus}`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className={`px-4 py-2 text-theme-sm font-medium text-white rounded-lg bg-error-500 hover:bg-error-600 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${fieldFocus}`}
          >
            {isSubmitting ? "Archiving…" : submitError ? "Try again" : "Archive"}
          </button>
        </>
      }
    />
  );
}
