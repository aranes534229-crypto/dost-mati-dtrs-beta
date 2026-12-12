import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { DIRECTION_LABELS, EVENT_LABELS } from "../constants";
import type {
  DocumentAuditDirection,
  DocumentAuditEvent,
} from "../types/document-audit.types";
import { formatRole } from "../utils/format-audit";

const EVENT_STYLES: Record<DocumentAuditEvent, string> = {
  created: "text-emerald-700 dark:text-emerald-400",
  created_from_queue: "text-sky-700 dark:text-sky-400",
  archived: "text-amber-700 dark:text-amber-400",
  deleted: "text-red-700 dark:text-red-400",
};

const BADGE_BASE =
  "inline-flex items-center gap-1 text-theme-xs font-medium whitespace-nowrap";

export function EventBadge({ event }: { event: DocumentAuditEvent }) {
  return (
    <span className={`${BADGE_BASE} ${EVENT_STYLES[event]}`}>
      {EVENT_LABELS[event] ?? event}
    </span>
  );
}

export function DirectionBadge({ direction }: { direction: DocumentAuditDirection }) {
  const Icon = direction === "incoming" ? ArrowDownLeft : ArrowUpRight;
  return (
    <span className={`${BADGE_BASE} text-gray-700 dark:text-gray-300`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {DIRECTION_LABELS[direction] ?? direction}
    </span>
  );
}

export function RolePill({ role }: { role: string }) {
  return (
    <span className="text-[11px] font-medium text-primary dark:text-secondary whitespace-nowrap">
      {formatRole(role)}
    </span>
  );
}
