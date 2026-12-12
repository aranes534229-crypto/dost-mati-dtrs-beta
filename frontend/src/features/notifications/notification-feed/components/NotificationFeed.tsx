import { Bell, CheckCheck, X } from "lucide-react";
import type { CSSProperties } from "react";
import { THIN_SCROLLBAR } from "../../../../contant/ThinScrollBar";
import type { TableShellProp } from "../../../../type/table-shell-prop";
import {
  NotificationSortOrder,
  type NotificationType,
} from "../../enums/notification.enums";
import { getScopeDescription } from "../constants";
import { type ReadFilter, useNotificationFeed } from "../hooks/use-notification-feed";
import NotificationItem from "./NotificationItem";
import {
  NotificationListSkeleton,
  NotificationMoreSkeleton,
} from "./NotificationSkeleton";

const READ_FILTERS: { value: ReadFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
];

const SORT_OPTIONS: { value: NotificationSortOrder; label: string }[] = [
  { value: NotificationSortOrder.NEWEST, label: "Newest first" },
  { value: NotificationSortOrder.OLDEST, label: "Oldest first" },
];

const selectClass =
  "h-9 rounded-lg border border-gray-200 bg-white px-3 text-theme-sm text-gray-700 focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20 dark:border-white/[0.08] dark:bg-gray-dark dark:text-gray-200";

const ghostButtonClass =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 px-3 text-theme-sm text-gray-600 transition-colors hover:border-secondary/40 hover:text-secondary disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-gray-200 disabled:hover:text-gray-600 dark:border-white/[0.08] dark:text-gray-300 dark:hover:text-blue-300";

export default function NotificationFeed({
  maxTableHeight = "560px",
  maxMobileHeight = "520px",
}: TableShellProp = {}) {
  const {
    roleId,
    readFilter,
    setReadFilter,
    type,
    setType,
    sort,
    setSort,
    hasFilters,
    resetFilters,
    notifications,
    groups,
    typeOptionGroups,
    markRead,
    markAllRead,
    isMarkingAll,
    canMarkAllRead,
    actionError,
    dismissActionError,
    isLoading,
    isFatalError,
    retry,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    retryNextPage,
    scrollRef,
    sentinelRef,
  } = useNotificationFeed();

  const scope = getScopeDescription(roleId);

  const scrollStyle = {
    "--list-h-mobile": maxMobileHeight,
    "--list-h-desktop": maxTableHeight,
    overflowAnchor: "none",
  } as CSSProperties;

  const emptyTitle =
    readFilter === "unread" && type === ""
      ? "You're all caught up"
      : hasFilters
        ? "No notifications match these filters"
        : "No notifications yet";

  const emptyBody = hasFilters
    ? "Try a different type or switch back to all notifications."
    : "Document activity and updates addressed to you will show up here.";

  return (
    <div className="space-y-5">
      {/* Scope banner — tells each role what lands in their inbox */}
      <div className="flex items-start gap-3 rounded-lg border border-primary/10 bg-primary/5 px-4 py-3 dark:border-primary/20 dark:bg-primary/10">
        <Bell
          className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary dark:text-secondary"
          aria-hidden="true"
        />
        <p className="text-theme-xs leading-relaxed text-primary dark:text-secondary/90">
          <span className="font-semibold">{scope.headline}</span> {scope.body}
        </p>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="Filter by read status"
          className="inline-flex w-fit rounded-lg bg-gray-100 p-0.5 dark:bg-gray-900"
        >
          {READ_FILTERS.map((filter) => {
            const active = readFilter === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                aria-pressed={active}
                onClick={() => setReadFilter(filter.value)}
                className={`rounded-md px-4 py-1.5 text-theme-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/50 ${
                  active
                    ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white"
                    : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by notification type"
            value={type}
            onChange={(e) => setType(e.target.value as NotificationType | "")}
            className={selectClass}
          >
            <option value="">All types</option>
            {typeOptionGroups.map((group) => (
              <optgroup key={group.category} label={group.label}>
                {group.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          <select
            aria-label="Sort notifications"
            value={sort}
            onChange={(e) => setSort(e.target.value as NotificationSortOrder)}
            className={selectClass}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="h-9 whitespace-nowrap rounded-lg border border-gray-200 px-3 text-theme-sm text-gray-500 transition-colors hover:border-danger/40 hover:text-danger dark:border-white/[0.08] dark:text-gray-400 dark:hover:text-danger"
            >
              Clear
            </button>
          )}

          <button
            type="button"
            onClick={markAllRead}
            disabled={isMarkingAll || !canMarkAllRead}
            className={ghostButtonClass}
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Mark all as read
          </button>
        </div>
      </div>

      {/* Mark-as-read failure (message comes from getApiErrorMessage) */}
      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-danger/20 bg-red-50 px-4 py-3 dark:border-danger/30 dark:bg-red-500/5"
        >
          <p className="min-w-0 flex-1 break-words text-theme-xs text-danger">
            {actionError}
          </p>
          <button
            type="button"
            onClick={dismissActionError}
            aria-label="Dismiss error"
            className="shrink-0 rounded-md p-0.5 text-danger/70 transition-colors hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Feed — scroll container is ALWAYS mounted so the observer's root stays valid */}
      <div
        ref={scrollRef}
        aria-busy={isLoading || isFetchingNextPage}
        className={`h-[var(--list-h-mobile)] space-y-4 overflow-y-auto pr-1 md:h-[var(--list-h-desktop)] ${THIN_SCROLLBAR}`}
        style={scrollStyle}
      >
        {isLoading ? (
          <NotificationListSkeleton count={5} />
        ) : isFatalError ? (
          <div className="rounded-xl border border-danger/20 bg-red-50 px-5 py-10 text-center dark:bg-red-500/5">
            <p className="text-theme-sm text-danger">
              Couldn't load notifications. Please try again.
            </p>
            <button
              type="button"
              onClick={retry}
              className="mt-3 rounded-lg border border-danger/30 px-3 py-1.5 text-theme-xs font-medium text-danger transition-colors hover:bg-danger/5"
            >
              Retry
            </button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-gray-200 bg-white px-5 py-12 text-center dark:border-white/[0.08] dark:bg-white/[0.03]">
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-gray-100 text-gray-400 dark:bg-white/[0.06] dark:text-gray-500">
              <Bell className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-theme-sm font-medium text-gray-700 dark:text-gray-200">
              {emptyTitle}
            </p>
            <p className="mt-1 text-theme-xs text-gray-400 dark:text-gray-500">
              {emptyBody}
            </p>
          </div>
        ) : (
          <>
            {groups.map((group) => (
              <section key={group.key} aria-labelledby={`notification-day-${group.key}`}>
                <h3
                  id={`notification-day-${group.key}`}
                  className="sticky top-0 z-[1] -mx-1 mb-2 bg-white/90 px-1 py-1.5 text-theme-xs font-semibold uppercase tracking-wide text-gray-500 backdrop-blur dark:bg-gray-dark/90 dark:text-gray-400"
                >
                  {group.label}
                </h3>
                <ul className="space-y-2">
                  {group.items.map((notification) => (
                    <NotificationItem
                      key={notification.id}
                      notification={notification}
                      onMarkRead={markRead}
                    />
                  ))}
                </ul>
              </section>
            ))}

            {/* Skeleton rows while the next page loads (above the sentinel so it stays last) */}
            {isFetchingNextPage && <NotificationMoreSkeleton count={2} />}

            {/* Sentinel: must be inside the scroll container, after the last row */}
            <div ref={sentinelRef} className="h-px" />

            {isFetchNextPageError && (
              <div className="py-2 text-center">
                <button
                  type="button"
                  onClick={retryNextPage}
                  className="text-theme-xs text-secondary underline-offset-2 hover:underline"
                >
                  Couldn't load more. Tap to retry
                </button>
              </div>
            )}

            {!hasNextPage && (
              <p className="py-2 text-center text-theme-xs text-gray-300 dark:text-gray-600">
                You've reached the end
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
