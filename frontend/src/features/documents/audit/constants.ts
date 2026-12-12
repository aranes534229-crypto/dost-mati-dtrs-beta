import type {
  DocumentAuditDirection,
  DocumentAuditEvent,
} from "./types/document-audit.types";

export const DEFAULT_PAGE_SIZE = 20;
export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

export const DIRECTION_OPTIONS: { value: DocumentAuditDirection; label: string }[] = [
  { value: "incoming", label: "Incoming" },
  { value: "outgoing", label: "Outgoing" },
];

export const EVENT_OPTIONS: { value: DocumentAuditEvent; label: string }[] = [
  { value: "created", label: "Created" },
  { value: "created_from_queue", label: "Created from queue" },
  { value: "archived", label: "Archived" },
  { value: "deleted", label: "Deleted" },
];

export const EVENT_LABELS: Record<DocumentAuditEvent, string> = {
  created: "Created",
  created_from_queue: "Created from queue",
  archived: "Archived",
  deleted: "Deleted",
};

export const DIRECTION_LABELS: Record<DocumentAuditDirection, string> = {
  incoming: "Incoming",
  outgoing: "Outgoing",
};

/** Keyed by RoleName; kept as string keys so unknown roles fall back gracefully. */
export const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  receiver_officer: "Receiver Officer",
  division: "Division",
};
