import {
  Activity,
  FileText,
  GitBranch,
  History,
  ListChecks,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { useIncomingDocumentFile } from "../../shared/hooks/api/use-incoming-document-file";
import { useRegenerateTrackingModal } from "../../shared/tracking/hooks/use-regenerate-tracking-modal";
import { useIncomingDocumentDetails } from "./api/use-incoming-document-detials";

export const DETAIL_TABS = [
  { id: "overview", label: "Overview", icon: FileText },
  { id: "routed-divisions", label: "Routed Divisions", icon: GitBranch },
  { id: "action-assignments", label: "Action Assignments", icon: ListChecks },
  { id: "status-history", label: "Status History", icon: History },
  { id: "activity", label: "Activity", icon: Activity },
] as const satisfies readonly {
  id: string;
  label: string;
  icon: LucideIcon;
}[];

export type DetailTabId = (typeof DETAIL_TABS)[number]["id"];

const DEFAULT_TAB: DetailTabId = "overview";

const isTabId = (value: string | null): value is DetailTabId =>
  DETAIL_TABS.some((tab) => tab.id === value);

export function useIncomingDocumentDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  // Unknown or missing ?tab= values fall back to Overview.
  const rawTab = searchParams.get("tab");
  const tab: DetailTabId = isTabId(rawTab) ? rawTab : DEFAULT_TAB;

  const setTab = useCallback(
    (next: DetailTabId) =>
      setSearchParams((prev) => {
        const params = new URLSearchParams(prev);
        params.set("tab", next);
        return params;
      }),
    [setSearchParams],
  );

  // Change-status modal. The page mounts the modal only while this is true,
  // so the modal's own form state resets on every open.
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const openStatusModal = useCallback(() => setIsStatusModalOpen(true), []);
  const closeStatusModal = useCallback(() => setIsStatusModalOpen(false), []);

  const detailsQuery = useIncomingDocumentDetails(id ?? "");
  const doc = detailsQuery.data;

  // Regenerate client tracking QR/link. Needs the document FILE id, not the
  // incoming document id.
  const trackingModal = useRegenerateTrackingModal(doc?.document_file_id);

  // The PDF is only shown on Overview. The 5-minute cache means switching
  // back to it doesn't refetch.
  const fileQuery = useIncomingDocumentFile({
    id,
    enabled: tab === "overview",
  });

  const progress = {
    inProgress: doc?.in_progress_assignment_count ?? 0,
    actionTaken: doc?.action_taken_count ?? 0,
  };

  return {
    tab,
    setTab,
    doc,
    trackingNo: doc ? (doc.code ?? doc.tracking_sequence) : undefined,
    isLoading: detailsQuery.isLoading,
    isError: detailsQuery.isError,
    retry: () => detailsQuery.refetch(),
    progress,
    file: {
      blob: fileQuery.data,
      isLoading: fileQuery.isLoading,
      isError: fileQuery.isError,
      retry: () => fileQuery.refetch(),
    },
    statusModal: {
      isOpen: isStatusModalOpen,
      open: openStatusModal,
      close: closeStatusModal,
    },
    trackingModal,
  };
}
