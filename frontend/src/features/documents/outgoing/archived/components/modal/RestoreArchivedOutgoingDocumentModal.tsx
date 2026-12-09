import { RotateCcw } from "lucide-react";
import Modal from "../../../../../../components/Modal";
import { useRestoreArchivedOutgoingDocumentModal } from "../../hooks/use-restore-archived0outgoing-document.modal";
import type { ArchivedOutgoingDocumentRow } from "../../types/archived-outgoing-document-row.type";

interface Props {
  document: ArchivedOutgoingDocumentRow;
  onClose: () => void;
}

const TITLE_ID = "restore-archived-outgoing-document-title";
const DESCRIPTION_ID = "restore-archived-outgoing-document-description";

export default function RestoreArchivedOutgoingDocumentModal({
  document: doc,
  onClose,
}: Props) {
  const { isRestoring, errorMessage, isStale, handleRestore } =
    useRestoreArchivedOutgoingDocumentModal({ document: doc, onClose });

  return (
    <Modal
      size="sm"
      role={errorMessage ? "alertdialog" : "dialog"}
      onClose={onClose}
      closeDisabled={isRestoring}
      onSubmit={handleRestore}
      labelledBy={TITLE_ID}
      describedBy={DESCRIPTION_ID}
      header={
        <>
          <div className="min-w-0">
            <h2
              id={TITLE_ID}
              className="text-theme-sm font-semibold text-gray-800 dark:text-white/90"
            >
              Restore Document
            </h2>
            <p className="mt-0.5 text-theme-xs text-gray-400 dark:text-gray-500">
              Move this document back to active Outgoing Documents.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isRestoring}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 disabled:opacity-50 dark:hover:bg-white/5 dark:hover:text-gray-200"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </>
      }
      body={
        <div className="space-y-4">
          <p
            id={DESCRIPTION_ID}
            className="text-theme-sm text-gray-600 dark:text-gray-400"
          >
            Are you sure you want to restore this document to Outgoing Documents?
          </p>

          <div className="space-y-1 rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-white/8 dark:bg-white/3">
            <p className="text-theme-xs font-medium text-primary dark:text-secondary">
              {doc.trackingNo}
            </p>
            <p className="text-theme-sm font-medium leading-snug text-gray-800 wrap-break-word dark:text-white/90">
              {doc.subject}
            </p>
            <p className="text-theme-xs text-gray-400 wrap-break-word dark:text-gray-500">
              To: {doc.to}
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-theme-xs text-danger"
            >
              {errorMessage}
            </div>
          )}
        </div>
      }
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isRestoring}
            className="rounded-lg border border-gray-200 px-4 py-2 text-theme-sm text-gray-500 transition-colors hover:border-gray-300 hover:text-gray-700 disabled:opacity-50 dark:border-white/8 dark:text-gray-400 dark:hover:text-gray-200"
          >
            {isStale ? "Close" : "Cancel"}
          </button>
          {!isStale && (
            <button
              type="submit"
              disabled={isRestoring}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-theme-sm font-medium text-white transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              <RotateCcw
                className={`h-4 w-4 ${isRestoring ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {isRestoring ? "Restoring…" : errorMessage ? "Try again" : "Restore"}
            </button>
          )}
        </>
      }
    />
  );
}
