import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { OUTGOING_STATUS_BADGE } from "../../../../../components/ui/badge/StatusBadge";
import { formatDate, formatDateTime } from "../../../../../utils/dateFormatter";
import type { AssignmentUser } from "../../../incoming/shared/types/assignment-user-types";
import type { ArchivedOutgoingDocumentResponse } from "../types/outgoing-archived-document.type";

const EMPTY = "—";
const COPIED_RESET_MS = 1500;

/** Your shared formatters expect a string, so guard null/empty here. */
function orEmpty(
  value: string | null | undefined,
  format: (iso: string) => string,
): string {
  return value ? format(value) : EMPTY;
}

function toUser(
  id: string | null,
  name: string | null,
  position: string | null,
): AssignmentUser | null {
  if (!name) return null;
  return { id: id ?? "", full_name: name, position } as AssignmentUser;
}

export function useArchivedOutgoingDocumentDetailsModal(
  raw: ArchivedOutgoingDocumentResponse,
) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    },
    [],
  );

  const copy = useCallback(async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      return;
    }
    setCopiedKey(key);
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setCopiedKey(null), COPIED_RESET_MS);
  }, []);

  const details = useMemo(
    () => ({
      // `code` is nullable for outgoing, so fall back to the bare sequence.
      trackingNo: raw.code ?? raw.tracking_sequence,
      statusConfig: OUTGOING_STATUS_BADGE[raw.status] ?? null,
      datePrepared: orEmpty(raw.date_prepared, formatDate),
      dateReceived: orEmpty(raw.date_received, formatDate),
      createdAt: orEmpty(raw.created_at, formatDateTime),
      archivedAt: orEmpty(raw.archived_at, formatDateTime),
      uploader: toUser(raw.uploader_id, raw.uploader_name, raw.uploader_position),
      archivedBy: toUser(
        raw.archived_by_id,
        raw.archived_by_name,
        raw.archived_by_position,
      ),
    }),
    [raw],
  );

  return { ...details, copiedKey, copy, EMPTY };
}
