import {
  formatDateTime,
  formatDayLabel,
  formatTime,
} from "../../../../utils/dateFormatter";
import { ROLE_LABELS } from "../constants";

export interface FormattedTimestamp {
  /** "Today", "Yesterday", or e.g. "Thu, Dec 10, 2026" (local time). */
  date: string;
  /** e.g. "8:14 AM". */
  time: string;
  /** Date and time, shown in the tooltip. */
  full: string;
}

export function formatAuditTimestamp(iso: string): FormattedTimestamp {
  const d = new Date(iso);

  // Intl throws a RangeError on an invalid Date, so fall back to the raw value.
  if (Number.isNaN(d.getTime())) {
    return { date: iso, time: "", full: iso };
  }

  return {
    date: formatDayLabel(d),
    time: formatTime(iso),
    full: formatDateTime(iso),
  };
}

export function formatRole(role: string): string {
  if (ROLE_LABELS[role]) return ROLE_LABELS[role];
  // Fallback: "some_role" -> "Some Role"
  return role
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
