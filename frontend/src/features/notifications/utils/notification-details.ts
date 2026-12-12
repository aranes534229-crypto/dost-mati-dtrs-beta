import { CATEGORY_LABEL, getNotificationMeta } from "../notification-feed/constants";
import type { NotificationResponse } from "../types/notification.type";
import {
  formatFullDate,
  humanizeStatus,
  readNumber,
  readString,
} from "./notification-format";

export interface DetailRow {
  label: string;
  value: string;
  /** Render in monospace. */
  mono?: boolean;
}

/** Metadata keys that are already shown by default or turned into a friendlier row below. */
const HANDLED_KEYS = new Set([
  "documentCode",
  "subject",
  "previousStatus",
  "newStatus",
  "divisionName",
  "assignmentCount",
]);

/**
 * Matches id-style keys so they never appear in the details:
 * id, ids, documentId, document_id, assignmentIds, documentID...
 * (case-sensitive on purpose so words like "valid" are not hidden)
 */
const ID_KEY = /(^|[_-])[Ii]ds?$|[a-z0-9]IDs?$|[a-z0-9]Ids?$/;

function labelForKey(key: string): string {
  const text = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatValue(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    const items = value.map(formatValue).filter((item): item is string => item !== null);
    return items.length > 0 ? items.join(", ") : null;
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/**
 * Everything worth showing about a notification, as plain label/value rows.
 * The tracking code is excluded because the row already shows it, and
 * internal IDs are excluded because they mean nothing to the reader.
 */
export function buildNotificationDetails(
  notification: NotificationResponse,
): DetailRow[] {
  const meta = getNotificationMeta(notification.type);
  const metadata = notification.metadata;
  const rows: DetailRow[] = [];

  const subject = readString(metadata, "subject");
  if (subject) rows.push({ label: "Subject", value: subject });

  const previousStatus = readString(metadata, "previousStatus");
  const newStatus = readString(metadata, "newStatus");
  if (previousStatus && newStatus) {
    rows.push({
      label: "Status change",
      value: `${humanizeStatus(previousStatus)} → ${humanizeStatus(newStatus)}`,
    });
  }

  const divisionName = readString(metadata, "divisionName");
  if (divisionName) rows.push({ label: "Division", value: divisionName });

  const assignmentCount = readNumber(metadata, "assignmentCount");
  if (assignmentCount !== null) {
    rows.push({ label: "Assignments", value: String(assignmentCount) });
  }

  rows.push(
    { label: "Type", value: meta.label },
    { label: "Category", value: CATEGORY_LABEL[meta.category] },
    { label: "Received", value: formatFullDate(notification.createdAt) },
    {
      label: "Status",
      value: notification.isRead
        ? notification.readAt
          ? `Read on ${formatFullDate(notification.readAt)}`
          : "Read"
        : "Unread",
    },
  );

  if (metadata) {
    Object.entries(metadata).forEach(([key, raw]) => {
      if (HANDLED_KEYS.has(key) || ID_KEY.test(key)) return;
      const value = formatValue(raw);
      if (value === null) return;
      rows.push({ label: labelForKey(key), value });
    });
  }

  return rows;
}
