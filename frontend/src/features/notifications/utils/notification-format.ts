import {
  formatDateTime,
  formatDayLabel,
  isSameLocalDay,
} from "../../../utils/dateFormatter";
import type { NotificationResponse } from "../types/notification.type";

type Metadata = NotificationResponse["metadata"];

export function readString(metadata: Metadata, key: string): string | null {
  const value = metadata?.[key];
  return typeof value === "string" && value.trim() ? value : null;
}

export function readNumber(metadata: Metadata, key: string): number | null {
  const value = metadata?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** "for_action" -> "For action" */
export function humanizeStatus(value: string): string {
  const text = value.replace(/[_-]+/g, " ").trim().toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const relativeFormatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export function formatRelativeTime(iso: string, now: number = Date.now()): string {
  const date = new Date(iso);
  const diffSeconds = Math.round((date.getTime() - now) / 1000);
  const abs = Math.abs(diffSeconds);

  if (abs < 45) return "Just now";
  if (abs < 3600) return relativeFormatter.format(Math.round(diffSeconds / 60), "minute");
  if (abs < 86400)
    return relativeFormatter.format(Math.round(diffSeconds / 3600), "hour");
  if (abs < 7 * 86400) {
    return relativeFormatter.format(Math.round(diffSeconds / 86400), "day");
  }
  return formatDateTime(iso);
}

/** Tooltip / details timestamp. Shares the app-wide date-time format. */
export const formatFullDate = formatDateTime;

export interface DayGroup<T> {
  key: string;
  label: string;
  items: T[];
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/** Groups consecutive items by local calendar day, preserving the incoming order. */
export function groupByDay<T extends { createdAt: string }>(
  items: T[],
  now: Date = new Date(),
): DayGroup<T>[] {
  const groups: DayGroup<T>[] = [];
  let lastDate: Date | null = null;

  for (const item of items) {
    const date = new Date(item.createdAt);
    const last = groups[groups.length - 1];

    if (last && lastDate && isSameLocalDay(date, lastDate)) {
      last.items.push(item);
    } else {
      groups.push({
        key: dayKey(date),
        label: formatDayLabel(date, now),
        items: [item],
      });
      lastDate = date;
    }
  }

  return groups;
}
