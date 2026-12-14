import { Archive, QrCode } from "lucide-react";
import { useEffect } from "react";
import PageMeta from "../../../../../components/common/PageMeta";
import type { KebabAction } from "../../../../../components/ui/kebab-menu/KebabMenu";
import { useNotificationRealtime } from "../../../../realtime/providers/notification-realtime.provider";
import ActivityTab from "../../shared/activity/components/ActivityTab";
import ArchiveDocumentModal from "../../shared/archive/compomemts/ArchiveDocumentModal";
import ChangeStatusModal from "../../shared/component/modal/ChangeStatusModal";
import StatusHistoryTab from "../../shared/status-history/components/StatusHistoryTab";
import RegenerateTrackingModal from "../../shared/tracking/components/RegenerateTrackingModal";
import ActionAssignmentsTab from "../assignment/components/ActionAssignmentsTab";
import { panelDomId, tabDomId } from "../constant";
import { useIncomingDocumentDetailsPage } from "../hooks/use-incoming-document-details-page";
import OverviewTab from "../overview/component/OverviewTab";
import RoutedDivisionsTab from "../routed-division/components/RoutedDivisionsTab";
import DetailsErrorState from "./DetialsErrorState";
import DetailsPageHeader from "./DetialsPageHeader";
import DetailsPageSkeleton from "./DetialsPageSkeleton";
import DetailsTabs from "./DetialsTabs";

export default function IncomingDocumentDetailsPage() {
  const {
    tab,
    setTab,
    doc,
    trackingNo,
    isLoading,
    isError,
    retry,
    progress,
    file,
    statusModal,
    archiveModal,
    trackingModal,
  } = useIncomingDocumentDetailsPage();

  const { joinIncomingDocument, leaveIncomingDocument } = useNotificationRealtime();

  // Join the dedicated room for this document so realtime assignment changes
  // (created for either division or main office) invalidate the details page queries.
  useEffect(() => {
    if (!doc?.id) {
      return;
    }

    joinIncomingDocument(doc.id);

    return () => {
      leaveIncomingDocument(doc.id);
    };
  }, [doc?.id, joinIncomingDocument, leaveIncomingDocument]);

  const headerActions: KebabAction[] = [
    {
      label: "Regenerate QR",
      icon: <QrCode className="h-4 w-4" aria-hidden="true" />,
      handler: trackingModal.open,
    },
    {
      label: "Archive",
      icon: <Archive className="h-4 w-4" aria-hidden="true" />,
      handler: archiveModal.open,
    },
  ];

  return (
    <>
      <PageMeta
        title={`${trackingNo ?? "Document Details"} | Document Tracking System`}
        description="Incoming document details — overview, routing, actions, status history, and activity."
      />

      <div className="space-y-4">
        {isLoading ? (
          <DetailsPageSkeleton />
        ) : isError || !doc ? (
          <DetailsErrorState onRetry={retry} />
        ) : (
          <>
            <div className="space-y-2">
              <DetailsPageHeader
                trackingNo={trackingNo ?? doc.tracking_sequence}
                subject={doc.subject}
                status={doc.status}
                onChangeStatus={statusModal.open}
                actions={headerActions}
              />
              <DetailsTabs activeTab={tab} onChange={setTab} />
            </div>
            <div role="tabpanel" id={panelDomId(tab)} aria-labelledby={tabDomId(tab)}>
              {tab === "overview" ? (
                <OverviewTab doc={doc} progress={progress} file={file} />
              ) : tab === "routed-divisions" ? (
                <RoutedDivisionsTab doc={doc} />
              ) : tab === "action-assignments" ? (
                <ActionAssignmentsTab incomingDocumentId={doc.id} />
              ) : tab === "status-history" ? (
                <StatusHistoryTab incomingDocumentId={doc.id} />
              ) : (
                <ActivityTab incomingDocumentId={doc.id} />
              )}
            </div>

            {/* Mounted only while open so the form state resets on every open. */}
            {statusModal.isOpen && (
              <ChangeStatusModal
                incomingDocumentId={doc.id}
                trackingNo={trackingNo ?? doc.tracking_sequence}
                currentStatus={doc.status}
                onClose={statusModal.close}
              />
            )}

            {/* Mounted only while open; on success it navigates back to the list. */}
            {archiveModal.isOpen && (
              <ArchiveDocumentModal
                incomingDocumentId={doc.id}
                trackingNo={trackingNo ?? doc.tracking_sequence}
                subject={doc.subject}
                onClose={archiveModal.close}
                onArchived={archiveModal.onArchived}
              />
            )}

            {/* Mounted only while open; the token is created by trackingModal.open(). */}
            {trackingModal.isOpen && (
              <RegenerateTrackingModal
                trackingNo={trackingNo ?? doc.tracking_sequence}
                trackingUrl={trackingModal.trackingUrl}
                isPending={trackingModal.isPending}
                isError={trackingModal.isError}
                onRetry={trackingModal.generate}
                onClose={trackingModal.close}
              />
            )}
          </>
        )}
      </div>
    </>
  );
}
