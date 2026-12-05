import { Archive, ArrowRight, GitBranch, Pencil, QrCode } from "lucide-react";
import Skeleton, { SkeletonTheme } from "react-loading-skeleton";
import FilePreview from "../../../../../components/FilePreview";
import DetailPanel, {
  DetailField,
  DetailFieldGrid,
  DetailSection,
} from "../../../../../components/master-detail/DetailPanel";
import StatusBadge, {
  INCOMING_STATUS_BADGE,
} from "../../../../../components/ui/badge/StatusBadge";
import KebabMenu, {
  type KebabAction,
} from "../../../../../components/ui/kebab-menu/KebabMenu";
import { formatDisplayName } from "../../../../../utils/formant-display-name";
import ArchiveDocumentModal from "../../shared/archive/action/compomemts/ArchiveDocumentModal";
import AssignDivisionModal from "../../shared/component/modal/AssignDivisionModal";
import ChangeStatusModal from "../../shared/component/modal/ChangeStatusModal";
import { STATUS_LABEL } from "../../shared/hooks/use-change-status-modal";
import RegenerateTrackingModal from "../../shared/tracking/components/RegenerateTrackingModal";
import type { IncomingDocumentRow } from "../../types/incoming-document-row.type";
import { useIncomingDocumentDetailPanel } from "../hooks/use-incoming-document-detials-panel";

interface IncomingDocumentDetailPanelProps {
  /** The selected row, or `null` when nothing is selected (panel closed). */
  row: IncomingDocumentRow | null;
  onClose: () => void;
}

/* Translucent gray reads correctly on both light and dark surfaces. */
const SKELETON_BASE = "rgba(156, 163, 175, 0.25)";
const SKELETON_HIGHLIGHT = "rgba(156, 163, 175, 0.4)";

const retryButtonClass =
  "rounded text-theme-sm font-medium text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40";

function AssignedDivisionsSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading assigned divisions"
      className="space-y-2"
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2.5 dark:border-white/8"
        >
          <Skeleton width={`${70 - i * 12}%`} height={14} />
          <Skeleton width={28} height={20} borderRadius={999} />
        </div>
      ))}
    </div>
  );
}

function FilePreviewSkeleton() {
  // Match FilePreview's rendered height so nothing shifts when it loads.
  return (
    <div role="status" aria-busy="true" aria-label="Loading document file">
      <Skeleton height={384} borderRadius={8} />
    </div>
  );
}

export default function IncomingDocumentDetailPanel({
  row,
  onClose,
}: IncomingDocumentDetailPanelProps) {
  const {
    doc,
    status,
    isOpen,
    file,
    divisions,
    onViewFullDetails,
    onCloseAssign,
    onAssignDivisions,
    isAssignOpen,
    onChangeStatus,
    isStatusOpen,
    onCloseStatus,
    onStatusChanged,
    onArchive,
    isArchiveOpen,
    onCloseArchive,
    onArchived,
    trackingModal,
  } = useIncomingDocumentDetailPanel({ row, onClose });

  if (!doc || !status) return null;

  // Kebab menu actions for the header
  const headerActions: KebabAction[] = [
    {
      label: "Regenerate QR",
      icon: <QrCode className="h-4 w-4" aria-hidden="true" />,
      handler: trackingModal.open,
    },
    {
      label: "Archive",
      icon: <Archive className="h-4 w-4" aria-hidden="true" />,
      handler: onArchive,
    },
  ];

  return (
    <>
      <DetailPanel
        isOpen={isOpen}
        onClose={onClose}
        // While a modal is up, block the panel's own Esc / backdrop / X so a
        // single Escape closes only the modal, not the panel underneath it.
        closeDisabled={
          isAssignOpen || isStatusOpen || isArchiveOpen || trackingModal.isOpen
        }
        eyebrow="Document details"
        title={doc.trackingNo}
        footer={
          <>
            {/* One primary action, rightmost; the supporting action sits to its left. */}
            <button
              type="button"
              onClick={onAssignDivisions}
              className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-theme-sm font-medium text-gray-700 transition hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40 dark:border-white/8 dark:bg-white/3 dark:text-gray-200 dark:hover:bg-white/5 sm:flex-none"
            >
              <GitBranch className="h-4 w-4" aria-hidden="true" />
              Assign Division
            </button>
            <button
              type="button"
              onClick={onViewFullDetails}
              className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-primary px-4 py-2.5 text-theme-sm font-medium text-white transition hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40 focus-visible:ring-offset-2 dark:ring-offset-gray-900 sm:flex-none"
            >
              View Full Details
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </>
        }
        body={
          <SkeletonTheme baseColor={SKELETON_BASE} highlightColor={SKELETON_HIGHLIGHT}>
            <div className="space-y-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate text-theme-xs text-gray-500 dark:text-gray-400">
                    Uploaded by{" "}
                    <span className="font-medium text-gray-700 dark:text-gray-300">
                      {!doc.uploaderName ? null : formatDisplayName(doc.uploaderName)}
                    </span>
                  </p>
                  <div className="shrink-0 flex items-center gap-2">
                    {/* The status text is the control: badge + pencil icon, one button.
                        The negative margin grows the tap target without moving the layout. */}
                    <button
                      type="button"
                      onClick={onChangeStatus}
                      aria-haspopup="dialog"
                      aria-label={`Change status. Current status: ${STATUS_LABEL[status]}`}
                      title="Change status"
                      className="group -m-1 inline-flex items-center gap-1.5 rounded-full p-1 transition hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40 dark:hover:bg-white/5"
                    >
                      <StatusBadge config={INCOMING_STATUS_BADGE[status]} />
                      <Pencil
                        className="h-3.5 w-3.5 text-gray-400 transition group-hover:text-gray-600 dark:text-gray-500 dark:group-hover:text-gray-300"
                        aria-hidden="true"
                      />
                    </button>
                    <KebabMenu
                      actions={headerActions}
                      title="Document actions"
                      className="shrink-0"
                    />
                  </div>
                </div>

                <h3 className="text-xl font-semibold leading-snug text-gray-800 wrap-break-word dark:text-white/90">
                  {doc.subject}
                </h3>

                {doc.summary ? (
                  <p className="whitespace-pre-line text-theme-sm text-gray-500 dark:text-gray-400">
                    {doc.summary}
                  </p>
                ) : (
                  <p className="text-theme-sm italic text-gray-400 dark:text-gray-500">
                    No summary available.
                  </p>
                )}
              </div>

              <DetailFieldGrid>
                <DetailField label="Sender">{doc.documentFrom}</DetailField>
                <DetailField label="Recipient">{doc.recipient}</DetailField>
                <DetailField label="Date received">{doc.dateReceived}</DetailField>
                <DetailField label="Created at">{doc.dateUploaded}</DetailField>
              </DetailFieldGrid>

              <DetailSection title="Document file">
                {file.isLoading ? (
                  <FilePreviewSkeleton />
                ) : (
                  <FilePreview
                    blob={file.blob}
                    fileName={doc.fileName}
                    isLoading={false}
                    isError={file.isError}
                    onRetry={file.retry}
                  />
                )}
              </DetailSection>

              <DetailSection title="Assigned divisions">
                {divisions.isLoading ? (
                  <AssignedDivisionsSkeleton />
                ) : divisions.isError ? (
                  <div className="flex items-center justify-between gap-3 text-theme-sm text-gray-500 dark:text-gray-400">
                    <span>Couldn't load assigned divisions.</span>
                    <button
                      type="button"
                      onClick={divisions.retry}
                      className={retryButtonClass}
                    >
                      Retry
                    </button>
                  </div>
                ) : divisions.isEmpty ? (
                  <p className="text-theme-sm italic text-gray-400 dark:text-gray-500">
                    Not assigned to any division yet.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {divisions.items.map((division) => (
                      <li
                        key={division.division_id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2.5 dark:border-white/8"
                      >
                        <span className="min-w-0 truncate text-theme-sm text-gray-700 dark:text-gray-200">
                          {division.division_name}
                        </span>
                        <span
                          className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-theme-xs font-medium text-gray-600 dark:bg-white/5 dark:text-gray-300"
                          title={`${division.total_assignments} assignment(s)`}
                        >
                          {division.total_assignments}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </DetailSection>
            </div>
          </SkeletonTheme>
        }
      />
      {isAssignOpen && <AssignDivisionModal doc={doc} onClose={onCloseAssign} />}
      {/* Mounted only while open so the form state resets on every open. */}
      {isStatusOpen && (
        <ChangeStatusModal
          incomingDocumentId={doc.id}
          trackingNo={doc.trackingNo}
          currentStatus={status}
          onStatusChanged={onStatusChanged}
          onClose={onCloseStatus}
        />
      )}
      {/* Mounted only while open; on success it closes itself and the panel. */}
      {isArchiveOpen && (
        <ArchiveDocumentModal
          incomingDocumentId={doc.id}
          trackingNo={doc.trackingNo}
          subject={doc.subject}
          onClose={onCloseArchive}
          onArchived={onArchived}
        />
      )}
      {/* Mounted only while open; the token is created by trackingModal.open(). */}
      {trackingModal.isOpen && (
        <RegenerateTrackingModal
          trackingNo={doc.trackingNo}
          trackingUrl={trackingModal.trackingUrl}
          isPending={trackingModal.isPending}
          isError={trackingModal.isError}
          onRetry={trackingModal.generate}
          onClose={trackingModal.close}
        />
      )}
    </>
  );
}
