import { Trash2 } from "lucide-react";
import Modal from "../../../../../../components/Modal";
import { useDeleteArchivedOutgoingDocumentModal } from "../../hooks/use-delete-archived-outgoing-document-modal";
import type { ArchivedOutgoingDocumentRow } from "../../types/archived-outgoing-document-row.type";

interface Props {
  document: ArchivedOutgoingDocumentRow;
  onClose: () => void;
}

const TITLE_ID = "delete-archived-outgoing-document-title";
const DESCRIPTION_ID = "delete-archived-outgoing-document-description";

export default function DeleteArchivedOutgoingDocumentModal({
  document: doc,
  onClose,
}: Props) {
  const { isDeleting, errorMessage, isStale, handleDelete } =
    useDeleteArchivedOutgoingDocumentModal({ document: doc, onClose });

  return (
    <Modal
      size="sm"
      role="alertdialog"
      onClose={onClose}
      closeDisabled={isDeleting}
      onSubmit={handleDelete}
      labelledBy={TITLE_ID}
      describedBy={DESCRIPTION_ID}
      header={
        <>
          <div className="min-w-0">
            <h2
              id={TITLE_ID}
              className="text-theme-sm font-semibold text-gray-800 dark:text-white/90"
            >
              Delete Document
            </h2>
            <p className="mt-0.5 text-theme-xs text-gray-400 dark:text-gray-500">
              Permanently remove this document from the archive.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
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
            Are you sure you want to permanently delete this document? This action cannot
            be undone.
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
            disabled={isDeleting}
            className="rounded-lg border border-gray-200 px-4 py-2 text-theme-sm text-gray-500 transition-colors hover:border-gray-300 hover:text-gray-700 disabled:opacity-50 dark:border-white/8 dark:text-gray-400 dark:hover:text-gray-200"
          >
            {isStale ? "Close" : "Cancel"}
          </button>
          {!isStale && (
            <button
              type="submit"
              disabled={isDeleting}
              className="inline-flex items-center gap-2 rounded-lg bg-danger px-4 py-2 text-theme-sm font-medium text-white transition-colors hover:bg-danger/90 disabled:opacity-50"
            >
              <Trash2
                className={`h-4 w-4 ${isDeleting ? "animate-pulse" : ""}`}
                aria-hidden="true"
              />
              {isDeleting ? "Deleting…" : errorMessage ? "Try again" : "Delete"}
            </button>
          )}
        </>
      }
    />
  );
}
