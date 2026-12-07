import { Trash2 } from "lucide-react";
import Input from "../../../../../../components/form/input/InputField";
import Modal from "../../../../../../components/Modal";
import { useDeleteArchivedIncomingDocumentModal } from "../../hooks/use-delete-archived-incoming-document-modal";
import type { ArchivedIncomingDocumentRow } from "../../types/archived-incoming-document-row.type";

interface Props {
  document: ArchivedIncomingDocumentRow;
  onClose: () => void;
}

const TITLE_ID = "delete-archived-document-title";
const DESCRIPTION_ID = "delete-archived-document-description";

export default function DeleteArchivedIncomingDocumentModal({
  document: doc,
  onClose,
}: Props) {
  const { isDeleting, confirmText, setConfirmText, isConfirmed, handleDelete } =
    useDeleteArchivedIncomingDocumentModal({ document: doc, onClose });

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
              This action cannot be undone.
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
          <div
            id={DESCRIPTION_ID}
            className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-theme-xs text-danger"
          >
            This will permanently delete the document and its uploaded file. It cannot be
            recovered or restored.
          </div>

          <div className="space-y-1 rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-white/8 dark:bg-white/3">
            <p className="text-theme-xs font-medium text-primary dark:text-secondary">
              {doc.trackingNo}
            </p>
            <p className="text-theme-sm font-medium leading-snug text-gray-800 wrap-break-word dark:text-white/90">
              {doc.subject}
            </p>
            <p className="text-theme-xs text-gray-400 wrap-break-word dark:text-gray-500">
              {doc.documentFrom}
            </p>
          </div>

          <Input
            size="sm"
            id="confirm-delete-tracking-no"
            name="confirm-delete-tracking-no"
            label={`Type ${doc.trackingNo} to confirm`}
            labelRequired
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder={doc.trackingNo}
            autoComplete="off"
            disabled={isDeleting}
          />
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
            Cancel
          </button>
          <button
            type="submit"
            disabled={isDeleting || !isConfirmed}
            className="inline-flex items-center gap-2 rounded-lg bg-danger px-4 py-2 text-theme-sm font-medium text-white transition-colors hover:bg-danger/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {isDeleting ? "Deleting…" : "Delete permanently"}
          </button>
        </>
      }
    />
  );
}
