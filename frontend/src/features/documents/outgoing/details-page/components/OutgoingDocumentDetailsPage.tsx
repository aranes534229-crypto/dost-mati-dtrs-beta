import { Archive } from "lucide-react";
import PageMeta from "../../../../../components/common/PageMeta";
import type { KebabAction } from "../../../../../components/ui/kebab-menu/KebabMenu";
import { useOutgoingDocumentDetailsPage } from "../hooks/use-outgoing-document-details-page";
import { BODY_GRID, FIT_HEIGHT } from "../layout";
import OutgoingArchiveConfirmModal from "./modal/OutgoingArchiveConfimModal";
import OutgoingWorkflowConfirmModal from "./modal/OutgoingWorkflowConfirmModal";
import OutgoingDetailsErrorState from "./OutgoingDetialsErrorState";
import OutgoingDetailsHeader from "./OutgoingDetialsHeader";
import OutgoingDetailsPanel from "./OutgoingDetialsPanel";
import OutgoingDetailsSkeleton from "./OutgoingDetialsSkeleton";
import OutgoingDocumentFileCard from "./OutgoingDocumentFileCard";
import OutgoingWorkflowBanner from "./OutgoingWorkflowBanner";

export default function OutgoingDocumentDetailsPage() {
  const {
    doc,
    trackingNo,
    file,
    fileName,
    isLoading,
    isError,
    retry,
    isArchived,
    transition,
    confirmModal,
    archiveModal,
  } = useOutgoingDocumentDetailsPage();

  const headerActions: KebabAction[] = archiveModal.canArchive
    ? [
        {
          label: "Archive",
          icon: <Archive className="h-4 w-4" aria-hidden="true" />,
          handler: archiveModal.open,
          disabled: Boolean(archiveModal.disabledReason),
          disabledReason: archiveModal.disabledReason,
        },
      ]
    : [];

  return (
    <>
      <PageMeta
        title={`${trackingNo ?? "Outgoing Document"} | Document Tracking System`}
        description="Outgoing document details — workflow status, overview, and file."
      />

      {/* From xl the page is one viewport tall (see layout.ts); below that it stacks and scrolls. */}
      <div className={`flex flex-col gap-4 ${FIT_HEIGHT}`}>
        {isLoading ? (
          <OutgoingDetailsSkeleton />
        ) : isError || !doc ? (
          <OutgoingDetailsErrorState onRetry={retry} />
        ) : (
          <>
            <OutgoingDetailsHeader
              trackingNo={doc.code}
              subject={doc.subject}
              status={doc.status}
              actions={headerActions}
            />

            <OutgoingWorkflowBanner
              status={doc.status}
              transition={transition}
              isArchived={isArchived}
              onAction={confirmModal.open}
            />

            {/* Both panels are capped by BODY_GRID so they stop growing on tall screens. */}
            <div className={BODY_GRID}>
              {/* Details come first on small screens; at xl the grid puts the PDF on the left. */}
              <OutgoingDetailsPanel doc={doc} />
              <OutgoingDocumentFileCard file={file} fileName={fileName ?? doc.code} />
            </div>

            {/*
              Mounted only while open so the dialog and its focus reset each time.
              It renders the step captured when it was opened, not the live
              `transition`, so a background refetch can't change what Confirm does.
            */}
            {confirmModal.pending && (
              <OutgoingWorkflowConfirmModal
                transition={confirmModal.pending.transition}
                fromStatus={confirmModal.pending.from}
                trackingNo={doc.code}
                subject={doc.subject}
                recipient={doc.to}
                isPending={confirmModal.isPending}
                errorMessage={confirmModal.errorMessage}
                onConfirm={confirmModal.confirm}
                onClose={confirmModal.close}
              />
            )}

            {archiveModal.isOpen && (
              <OutgoingArchiveConfirmModal
                trackingNo={doc.code}
                subject={doc.subject}
                isPending={archiveModal.isPending}
                errorMessage={archiveModal.errorMessage}
                onConfirm={archiveModal.confirm}
                onClose={archiveModal.close}
              />
            )}
          </>
        )}
      </div>
    </>
  );
}
