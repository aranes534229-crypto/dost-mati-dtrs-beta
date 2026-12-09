import type { ReactNode } from "react";
import Modal from "../../../../../../components/Modal";
import StatusBadge from "../../../../../../components/ui/badge/StatusBadge";
import { CopyIcon } from "../../../../../../icons";
import UserTag from "../../../../incoming/shared/component/UserTag";
import { useArchivedOutgoingDocumentDetailsModal } from "../../hooks/use-archived-outgoing-document-details.modal";
import type { ArchivedOutgoingDocumentResponse } from "../../types/outgoing-archived-document.type";

interface Props {
  document: ArchivedOutgoingDocumentResponse;
  onClose: () => void;
}

const USER_UNAVAILABLE_LABEL = "User not available";

const LABEL_CLASS =
  "text-theme-xs font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-t border-gray-100 pt-5 dark:border-white/8">
      <h3 className="text-theme-xs font-semibold text-gray-800 dark:text-white/90">
        {title}
      </h3>
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function Field({
  label,
  children,
  full = false,
}: {
  label: string;
  children: ReactNode;
  full?: boolean;
}) {
  return (
    <div className={`min-w-0 ${full ? "sm:col-span-2" : ""}`}>
      <p className={LABEL_CLASS}>{label}</p>
      <div className="mt-1 text-theme-sm text-gray-700 dark:text-gray-300 wrap-break-word">
        {children}
      </div>
    </div>
  );
}

export default function ArchivedOutgoingDocumentDetailsModal({
  document: doc,
  onClose,
}: Props) {
  const {
    trackingNo,
    statusConfig,
    datePrepared,
    dateReceived,
    createdAt,
    archivedAt,
    uploader,
    archivedBy,
    copiedKey,
    copy,
    EMPTY,
  } = useArchivedOutgoingDocumentDetailsModal(doc);

  const statusBadge = statusConfig ? (
    <StatusBadge config={statusConfig} />
  ) : (
    <span className="text-theme-xs text-gray-500 dark:text-gray-400">{doc.status}</span>
  );

  const copyCodeButton = (
    <button
      type="button"
      onClick={() => copy("tracking no.", trackingNo)}
      aria-label="Copy tracking no."
      className="shrink-0 rounded-md p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/5 dark:hover:text-gray-200"
    >
      {copiedKey === "tracking no." ? (
        <span className="text-theme-xs font-medium text-green-600 dark:text-green-400">
          Copied
        </span>
      ) : (
        <CopyIcon className="size-4" />
      )}
    </button>
  );

  return (
    <Modal
      size="lg"
      onClose={onClose}
      header={
        <>
          <div className="min-w-0">
            <h2 className="text-theme-sm font-semibold text-gray-800 dark:text-white/90">
              Archived Document Details
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-theme-xs text-gray-400 dark:text-gray-500">
                {trackingNo}
              </span>
              {copyCodeButton}
              {statusBadge}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/5 dark:hover:text-gray-200"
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
        <div className="space-y-6">
          <h3 className="text-theme-sm font-semibold text-gray-800 wrap-break-word dark:text-white/90">
            {doc.subject || EMPTY}
          </h3>

          <Section title="Document">
            <Field label="To">{doc.to || EMPTY}</Field>
            <Field label="Date Prepared">{datePrepared}</Field>
            <Field label="Date Received">{dateReceived}</Field>
            <Field label="Received By">{doc.received_by || EMPTY}</Field>
            <Field label="File Name" full>
              {doc.file_name || EMPTY}
            </Field>
            <Field label="Summary" full>
              <span className="whitespace-pre-line">{doc.summary || EMPTY}</span>
            </Field>
          </Section>

          <Section title="Activity">
            <Field label="Archived By">
              <UserTag
                person={archivedBy}
                size="md"
                showPosition
                unknownLabel={USER_UNAVAILABLE_LABEL}
              />
            </Field>
            <Field label="Archived At">{archivedAt}</Field>
            <Field label="Uploaded By">
              <UserTag
                person={uploader}
                size="md"
                showPosition
                unknownLabel={USER_UNAVAILABLE_LABEL}
              />
            </Field>
            <Field label="Uploaded At">{createdAt}</Field>
          </Section>
        </div>
      }
      footer={
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-gray-200 px-4 py-2 text-theme-sm text-gray-500 transition-colors hover:border-gray-300 hover:text-gray-700 dark:border-white/8 dark:text-gray-400 dark:hover:text-gray-200"
        >
          Close
        </button>
      }
    />
  );
}
