import { useState } from "react";
import { Link } from "react-router";
import { Dropdown } from "../../../../components/ui/dropdown/Dropdown";
import { DropdownItem } from "../../../../components/ui/dropdown/DropdownItem";
import { getNotificationMeta, TONE_STYLES } from "../../notification-feed/constants";
import { useHasUnreadNotifications } from "../../shared/hooks/api/use-has-un-read-notifications";
import { formatRelativeTime } from "../../utils/notification-format";
import { useLatestNotifications } from "../hooks/use-latest-notifications";
import NotificationDropdownSkeleton from "./NotificationDropdownSkeleton";

const NOTIFICATIONS_PATH = "/notification";

export default function NotificationDropdown() {
  const { notifications, unreadCount, isLoading, isError, retry } =
    useLatestNotifications();
  const { data: hasUnread = false, isLoading: isCheckingUnread } =
    useHasUnreadNotifications();
  const [isOpen, setIsOpen] = useState(false);

  function toggleDropdown() {
    setIsOpen((v) => !v);
  }

  function closeDropdown() {
    setIsOpen(false);
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={
          isCheckingUnread
            ? "Notifications, checking for new"
            : hasUnread
              ? "Notifications, you have unread notifications"
              : "Notifications"
        }
        aria-expanded={isOpen}
        aria-busy={isCheckingUnread}
        className="relative flex items-center justify-center text-gray-500 transition-colors bg-white border border-gray-200 rounded-full dropdown-toggle hover:text-gray-700 h-8 w-8 hover:bg-gray-100 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
        onClick={toggleDropdown}
      >
        {/* Unread indicator: spinner while loading, dot when there are unread */}
        {isCheckingUnread ? (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 z-10 h-3 w-3 animate-spin rounded-full border-2 border-gray-300 border-t-orange-400 dark:border-gray-600 dark:border-t-orange-400"
          />
        ) : (
          hasUnread && (
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -top-0.5 z-10 flex h-2.5 w-2.5"
            >
              <span className="absolute inline-flex w-full h-full bg-orange-400 rounded-full opacity-75 animate-ping" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-orange-400" />
            </span>
          )
        )}
        <svg
          className="fill-current"
          width="20"
          height="20"
          viewBox="0 0 20 20"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M10.75 2.29248C10.75 1.87827 10.4143 1.54248 10 1.54248C9.58583 1.54248 9.25004 1.87827 9.25004 2.29248V2.83613C6.08266 3.20733 3.62504 5.9004 3.62504 9.16748V14.4591H3.33337C2.91916 14.4591 2.58337 14.7949 2.58337 15.2091C2.58337 15.6234 2.91916 15.9591 3.33337 15.9591H4.37504H15.625H16.6667C17.0809 15.9591 17.4167 15.6234 17.4167 15.2091C17.4167 14.7949 17.0809 14.4591 16.6667 14.4591H16.375V9.16748C16.375 5.9004 13.9174 3.20733 10.75 2.83613V2.29248ZM14.875 14.4591V9.16748C14.875 6.47509 12.6924 4.29248 10 4.29248C7.30765 4.29248 5.12504 6.47509 5.12504 9.16748V14.4591H14.875ZM8.00004 17.7085C8.00004 18.1228 8.33583 18.4585 8.75004 18.4585H11.25C11.6643 18.4585 12 18.1228 12 17.7085C12 17.2943 11.6643 16.9585 11.25 16.9585H8.75004C8.33583 16.9585 8.00004 17.2943 8.00004 17.7085Z"
            fill="currentColor"
          />
        </svg>
      </button>

      <Dropdown
        isOpen={isOpen}
        onClose={closeDropdown}
        className="absolute -right-[240px] mt-[17px] flex max-h-[480px] w-[350px] flex-col rounded-2xl border border-gray-200 bg-white p-3 shadow-theme-lg dark:border-gray-800 dark:bg-gray-dark sm:w-[361px] lg:right-0"
      >
        {/* ── Header ── */}
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-gray-100 dark:border-gray-700">
          <h5 className="text-lg font-semibold text-gray-800 dark:text-gray-200">
            Notifications
            {unreadCount > 0 && (
              <span className="ml-2 inline-flex items-center justify-center px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-orange-400 text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </h5>
          <button
            type="button"
            onClick={closeDropdown}
            aria-label="Close notifications"
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-white/[0.05] dark:hover:text-gray-200 transition-colors"
          >
            <svg
              className="fill-current w-5 h-5"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M6.21967 7.28131C5.92678 6.98841 5.92678 6.51354 6.21967 6.22065C6.51256 5.92775 6.98744 5.92775 7.28033 6.22065L11.999 10.9393L16.7176 6.22078C17.0105 5.92789 17.4854 5.92788 17.7782 6.22078C18.0711 6.51367 18.0711 6.98855 17.7782 7.28144L13.0597 12L17.7782 16.7186C18.0711 17.0115 18.0711 17.4863 17.7782 17.7792C17.4854 18.0721 17.0105 18.0721 16.7176 17.7792L11.999 13.0607L7.28033 17.7794C6.98744 18.0722 6.51256 18.0722 6.21967 17.7794C5.92678 17.4865 5.92678 17.0116 6.21967 16.7187L10.9384 12L6.21967 7.28131Z"
                fill="currentColor"
              />
            </svg>
          </button>
        </div>

        {/* ── List ── */}
        <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar">
          {isLoading ? (
            <NotificationDropdownSkeleton count={5} />
          ) : isError ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <p className="text-theme-sm text-danger">Couldn't load notifications.</p>
              <button
                type="button"
                onClick={retry}
                className="rounded-lg border border-danger/30 px-3 py-1.5 text-theme-xs font-medium text-danger transition-colors hover:bg-danger/5"
              >
                Retry
              </button>
            </div>
          ) : notifications.length === 0 ? (
            <p className="flex items-center justify-center py-10 text-theme-sm text-gray-400 dark:text-gray-500">
              No notifications.
            </p>
          ) : (
            <ul className="flex flex-col gap-1">
              {notifications.map((notification) => {
                const meta = getNotificationMeta(notification.type);
                const tone = TONE_STYLES[meta.tone];
                const Icon = meta.icon;
                const unread = !notification.isRead;

                return (
                  <li key={notification.id}>
                    {/* Read-only: clicking just goes to the full notifications page */}
                    <DropdownItem
                      tag="a"
                      to={NOTIFICATIONS_PATH}
                      onItemClick={closeDropdown}
                      baseClassName="flex w-full gap-3 rounded-lg text-left"
                      className={`px-3 py-2.5 transition-colors hover:bg-gray-100 dark:hover:bg-white/[0.05] ${
                        unread ? "bg-primary/[0.03] dark:bg-secondary/[0.04]" : ""
                      }`}
                    >
                      <Icon
                        className={`mt-0.5 h-5 w-5 shrink-0 ${tone.icon}`}
                        aria-hidden="true"
                      />

                      <span className="block min-w-0 flex-1">
                        <span
                          className={`line-clamp-2 block text-theme-sm ${
                            unread
                              ? "font-medium text-gray-800 dark:text-white/90"
                              : "text-gray-500 dark:text-gray-400"
                          }`}
                        >
                          {notification.message}
                          {unread && <span className="sr-only"> (unread)</span>}
                        </span>
                        <time
                          dateTime={notification.createdAt}
                          className="mt-1 block text-theme-xs text-gray-400 dark:text-gray-500"
                        >
                          {formatRelativeTime(notification.createdAt)}
                        </time>
                      </span>

                      {unread && (
                        <span
                          aria-hidden="true"
                          className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary dark:bg-secondary"
                        />
                      )}
                    </DropdownItem>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* ── Footer ── */}
        <Link
          to={NOTIFICATIONS_PATH}
          onClick={closeDropdown}
          className="block px-4 py-2 mt-3 text-sm font-medium text-center text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400 dark:hover:bg-white/[0.05]"
        >
          View All Notifications
        </Link>
      </Dropdown>
    </div>
  );
}
