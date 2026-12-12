import { Check, ChevronDown } from "lucide-react";
import { useId, useMemo, useState } from "react";
import type { NotificationResponse } from "../../types/notification.type";
import { buildNotificationDetails } from "../../utils/notification-details";
import {
  formatFullDate,
  formatRelativeTime,
  readString,
} from "../../utils/notification-format";
import { getNotificationMeta, TONE_STYLES } from "../constants";
import CopyableCode from "./CopyableCode";

interface NotificationItemProps {
  notification: NotificationResponse;
  onMarkRead: (id: string) => void;
}

export default function NotificationItem({
  notification,
  onMarkRead,
}: NotificationItemProps) {
  const [showDetails, setShowDetails] = useState(false);
  const detailsId = useId();

  const meta = getNotificationMeta(notification.type);
  const tone = TONE_STYLES[meta.tone];
  const Icon = meta.icon;
  const unread = !notification.isRead;

  const documentCode = readString(notification.metadata, "documentCode");

  // Only built once the user asks for it.
  const details = useMemo(
    () => (showDetails ? buildNotificationDetails(notification) : []),
    [showDetails, notification],
  );

  return (
    <li
      className={`relative rounded-xl border transition-colors ${
        unread
          ? "border-gray-200 bg-secondary/[0.04] dark:border-white/[0.08] dark:bg-secondary/[0.08]"
          : "border-gray-100 bg-white dark:border-white/[0.05] dark:bg-white/[0.02]"
      }`}
    >
      {unread && (
        <span
          aria-hidden="true"
          className={`absolute inset-y-3 left-0 w-1 rounded-r-full ${tone.bar}`}
        />
      )}

      <div className="flex items-start gap-3 py-3.5 pl-4 pr-3">
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${tone.icon}`} aria-hidden="true" />

        <div className="min-w-0 flex-1">
          {/* Title + message (display only, no navigation) */}
          <div>
            <div className="flex items-start justify-between gap-3">
              <span
                className={`text-theme-sm leading-5 ${
                  unread
                    ? "font-semibold text-gray-900 dark:text-white"
                    : "font-medium text-gray-700 dark:text-gray-300"
                }`}
              >
                {notification.title}
                {/* Read state is conveyed by text as well as colour/weight. */}
                {unread && <span className="sr-only"> (unread)</span>}
              </span>
              <time
                dateTime={notification.createdAt}
                title={formatFullDate(notification.createdAt)}
                className="shrink-0 text-theme-xs text-gray-400 dark:text-gray-500"
              >
                {formatRelativeTime(notification.createdAt)}
              </time>
            </div>

            <p
              className={`mt-0.5 text-theme-sm text-gray-500 dark:text-gray-400 ${
                showDetails ? "" : "line-clamp-2"
              }`}
            >
              {notification.message}
            </p>
          </div>

          {/* Default view stops here: message + copyable tracking code */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            {documentCode ? <CopyableCode code={documentCode} /> : <span />}

            <button
              type="button"
              onClick={() => setShowDetails((value) => !value)}
              aria-expanded={showDetails}
              aria-controls={detailsId}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-theme-xs text-gray-500 transition-colors hover:text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/50 dark:text-gray-400 dark:hover:text-blue-300"
            >
              {showDetails ? "Hide details" : "Details"}
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  showDetails ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
          </div>

          {showDetails && (
            <dl
              id={detailsId}
              className="mt-2 grid gap-x-6 gap-y-2.5 border-t border-gray-100 pt-3 dark:border-white/[0.06] sm:grid-cols-2"
            >
              {details.map((row, index) => (
                <div key={`${row.label}-${index}`} className="min-w-0">
                  <dt className="text-theme-xs text-gray-400 dark:text-gray-500">
                    {row.label}
                  </dt>
                  <dd
                    className={`mt-0.5 text-theme-xs text-gray-700 dark:text-gray-300 ${
                      row.mono ? "break-all font-mono" : "break-words"
                    }`}
                  >
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {unread && (
          <button
            type="button"
            onClick={() => onMarkRead(notification.id)}
            aria-label={`Mark "${notification.title}" as read`}
            title="Mark as read"
            className="-mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/50 dark:hover:bg-white/5"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </li>
  );
}
