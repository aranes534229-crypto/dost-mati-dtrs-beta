import { useState } from "react";
import { useNavigate } from "react-router";
import { useAssignedDivisionNoticeCounts } from "../../shared/hooks/api/use-assigned-division-notice-count";
import { useIncomingDocumentFile } from "../../shared/hooks/api/use-incoming-document-file";
import { useRegenerateTrackingModal } from "../../shared/tracking/hooks/use-regenerate-tracking-modal";
import type { IncomingDocumentStatus } from "../../types/incoming-document.type";
import type { IncomingDocumentRow } from "../../types/incoming-document-row.type";

/**
 * A status the panel has just saved. `from` is the status the parent's row had
 * at that moment, so the override only applies while the parent's row is still
 * stale. Once the parent refetches and `row.status` differs from `from`, the
 * parent's value wins again.
 */
interface StatusOverride {
  id: string;
  from: IncomingDocumentStatus;
  to: IncomingDocumentStatus;
}

interface Options {
  /** The selected row, or `null` when nothing is selected (panel closed). */
  row: IncomingDocumentRow | null;
  onClose: () => void;
}

export function useIncomingDocumentDetailPanel({ row, onClose }: Options) {
  const navigate = useNavigate();

  // Remember the last selected row so the content doesn't blank out
  // while the panel is sliding closed.
  const [lastRow, setLastRow] = useState(row);
  if (row && row !== lastRow) setLastRow(row);

  const doc = row ?? lastRow;
  const isOpen = row !== null;

  // Only fetch once the panel is actually open.
  const fileQuery = useIncomingDocumentFile({ id: doc?.id, enabled: isOpen });
  const divisionsQuery = useAssignedDivisionNoticeCounts(doc?.id, isOpen);

  const divisionItems = divisionsQuery.data ?? [];

  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const onAssignDivisions = () => setIsAssignOpen(true);
  const onCloseAssign = () => setIsAssignOpen(false);

  // Change-status modal. The panel mounts it only while this is true,
  // so the modal's own form state resets on every open.
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const onChangeStatus = () => setIsStatusOpen(true);
  const onCloseStatus = () => setIsStatusOpen(false);

  // Archive confirmation modal. Mounted only while open, same as above.
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const onArchive = () => setIsArchiveOpen(true);
  const onCloseArchive = () => setIsArchiveOpen(false);

  // The document is gone from the active list, so close the modal and the panel.
  const onArchived = () => {
    setIsArchiveOpen(false);
    onClose();
  };

  // Regenerate tracking QR/link modal.
  const trackingModal = useRegenerateTrackingModal(doc?.documentFileId);

  // Show the new status immediately after a successful change, without
  // waiting for the parent to hand down a fresh row.
  const [statusOverride, setStatusOverride] = useState<StatusOverride | null>(null);

  const status: IncomingDocumentStatus | undefined =
    doc && statusOverride?.id === doc.id && statusOverride.from === doc.status
      ? statusOverride.to
      : doc?.status;

  const onStatusChanged = (next: IncomingDocumentStatus) => {
    if (!doc) return;
    setStatusOverride({ id: doc.id, from: doc.status, to: next });
  };

  const onViewFullDetails = () => {
    if (!doc) return;
    onClose();
    navigate(`/incoming/${doc.id}`);
  };

  return {
    doc,
    /** The status to display: the just-saved one, else the row's own. */
    status,
    isOpen,
    onClose,
    file: {
      blob: fileQuery.data,
      isLoading: fileQuery.isLoading,
      isError: fileQuery.isError,
      retry: () => fileQuery.refetch(),
    },
    divisions: {
      items: divisionItems,
      isLoading: divisionsQuery.isLoading,
      isError: divisionsQuery.isError,
      isEmpty:
        !divisionsQuery.isLoading &&
        !divisionsQuery.isError &&
        divisionItems.length === 0,
      retry: () => divisionsQuery.refetch(),
    },
    onViewFullDetails,

    onAssignDivisions,
    isAssignOpen,
    onCloseAssign,

    onChangeStatus,
    isStatusOpen,
    onCloseStatus,
    onStatusChanged,

    // Archive
    onArchive,
    isArchiveOpen,
    onCloseArchive,
    onArchived,

    // Regenerate tracking
    trackingModal,
  };
}
