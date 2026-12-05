import {
  Check,
  ClipboardCheck,
  GitBranch,
  History,
  type LucideIcon,
  Plus,
  Trash2,
  Unlink,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import Skeleton, { SkeletonTheme } from "react-loading-skeleton";
import { THIN_SCROLLBAR } from "../../../../../../contant/ThinScrollBar";
import { formatDateTime } from "../../../../../../utils/dateFormatter";
import { SKELETON_BASE, SKELETON_HIGHLIGHT } from "../../../detials-page/constant";
import { IncomingDocumentActivityType } from "../../../enum/incoming-document-activity-type.enum";
import type { IncomingDocumentStatus } from "../../../types/incoming-document.type";
import type { IncomingDocumentActivity } from "../../../types/incoming-document-activity.types";
import { secondaryButton } from "../../detial-panel-form-style-constant";
import { STATUS_LABEL } from "../../hooks/use-change-status-modal";
import { useActivityTab } from "../hooks/use-activity-tab";

interface ActivityTabProps {
  incomingDocumentId: string;
  /**
   * Height of the scrollable list. Applied as a fixed height (not a max-height),
   * the same as the Status History tab, the Action Assignments tab and the
   * Routed Divisions table, so all tabs keep the same size.
   */
  maxListHeight?: string;
}

const fieldFocus =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40";

/** The timeline rail: a left border that each entry's marker sits on. */
const RAIL =
  "my-4 ml-4 border-l border-gray-200 pr-4 dark:border-white/10 sm:ml-6 sm:pr-6";

/* -------------------------------------------------------------------------- */
/*  Event look                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Colour carries one meaning: what kind of thing happened.
 *   info     a status change
 *   neutral  something was set up (routed, assignment created)
 *   success  progress on an assignment (acknowledged, action taken)
 *   danger   something was taken away (unrouted, assignment deleted)
 * The sentence always says what happened, so colour is never the only cue.
 */
const TONE = {
  info: "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15 dark:text-blue-light-400",
  neutral: "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-300",
  success: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400",
  danger: "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-400",
} as const;

interface EventVisual {
  icon: LucideIcon;
  tone: string;
}

const EVENT_VISUAL: Record<IncomingDocumentActivityType, EventVisual> = {
  [IncomingDocumentActivityType.STATUS_UPDATED]: { icon: History, tone: TONE.info },
  [IncomingDocumentActivityType.DIVISION_ROUTED]: {
    icon: GitBranch,
    tone: TONE.neutral,
  },
  [IncomingDocumentActivityType.DIVISION_UNROUTED]: {
    icon: Unlink,
    tone: TONE.danger,
  },
  [IncomingDocumentActivityType.ASSIGNMENT_CREATED]: {
    icon: Plus,
    tone: TONE.neutral,
  },
  [IncomingDocumentActivityType.ASSIGNMENT_ACKNOWLEDGED]: {
    icon: Check,
    tone: TONE.success,
  },
  [IncomingDocumentActivityType.ASSIGNMENT_ACTION_TAKEN]: {
    icon: ClipboardCheck,
    tone: TONE.success,
  },
  [IncomingDocumentActivityType.ASSIGNMENT_DELETED]: {
    icon: Trash2,
    tone: TONE.danger,
  },
};

/** Used when the API sends a type this UI doesn't know yet. */
const FALLBACK_VISUAL: EventVisual = { icon: History, tone: TONE.neutral };

/** Same text colours as the status badge in the page header. */
const STATUS_TEXT: Record<IncomingDocumentStatus, string> = {
  pending: "text-warning-600 dark:text-warning-400",
  ongoing: "text-blue-light-600 dark:text-blue-light-400",
  complete: "text-success-600 dark:text-success-400",
};

/**
 * Shared by the real marker and the skeleton marker so both sit in exactly the
 * same place. -left-[10.5px] centres the 20px marker on the 1px rail.
 */
const MARKER_BASE =
  "absolute -left-[10.5px] top-0 flex h-5 w-5 items-center justify-center rounded-full";

const timeFormat = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

/** Long text is clamped to this many characters' worth before "Show more". */
const CLAMP_THRESHOLD = 180;

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

/** Statuses are stored as plain strings in metadata; map them back safely. */
function toStatus(value?: string): IncomingDocumentStatus | undefined {
  const key = value?.toLowerCase();

  // biome-ignore lint/suspicious/noPrototypeBuiltins: This uses an ES5-compatible API,
  if (!key || !Object.prototype.hasOwnProperty.call(STATUS_LABEL, key)) {
    return undefined;
  }

  return key as IncomingDocumentStatus;
}

function statusLabel(value?: string): string {
  const status = toStatus(value);
  return status ? STATUS_LABEL[status] : (value ?? "—");
}

/**
 * The words after the actor's name, plus the thing the event is about (shown
 * semibold). Returns `null` for types this UI doesn't know, so the entry falls
 * back to the description the backend wrote.
 */
function describe(
  activity: IncomingDocumentActivity,
): { verb: string; target?: string } | null {
  const metadata = activity.metadata ?? {};
  const isMain = metadata.officeType === "MAIN";
  const division = metadata.divisionName ?? "a division";

  switch (activity.activity_type) {
    case IncomingDocumentActivityType.DIVISION_ROUTED:
      return { verb: "routed this document to", target: division };
    case IncomingDocumentActivityType.DIVISION_UNROUTED:
      return { verb: "unrouted this document from", target: division };
    case IncomingDocumentActivityType.ASSIGNMENT_CREATED:
      return isMain
        ? { verb: "created the", target: "main office assignment" }
        : { verb: "created an assignment for", target: division };
    case IncomingDocumentActivityType.ASSIGNMENT_ACKNOWLEDGED:
      return isMain
        ? { verb: "acknowledged the", target: "main office assignment" }
        : { verb: "acknowledged the assignment for", target: division };
    case IncomingDocumentActivityType.ASSIGNMENT_ACTION_TAKEN:
      return isMain
        ? { verb: "submitted an action taken for the", target: "main office" }
        : { verb: "submitted an action taken for", target: division };
    case IncomingDocumentActivityType.ASSIGNMENT_DELETED:
      return isMain
        ? { verb: "deleted the", target: "main office assignment" }
        : { verb: "deleted the assignment for", target: division };
    default:
      return null;
  }
}

/* -------------------------------------------------------------------------- */
/*  Small pieces                                                              */
/* -------------------------------------------------------------------------- */

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-2">
      <p className="mb-1.5 text-theme-xs font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500">
        {label}
      </p>
      {children}
    </div>
  );
}

/** Long text is clamped to three lines with a Show more / Show less toggle. */
function ExpandableText({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const isLong = text.length > CLAMP_THRESHOLD;

  return (
    <div className="rounded-lg bg-gray-50 px-3 py-2.5 dark:bg-white/3">
      <p
        className={`wrap-break-word whitespace-pre-line text-theme-sm text-gray-800 dark:text-white/90 ${
          isLong && !expanded ? "line-clamp-3" : ""
        }`}
      >
        {text}
      </p>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className={`mt-1.5 rounded text-theme-xs font-medium text-primary hover:underline dark:text-secondary ${fieldFocus}`}
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}

function ListSkeleton({ rows, label }: { rows: number; label: string }) {
  const skeletonKeys = Array.from({ length: rows }, () => crypto.randomUUID());

  return (
    <SkeletonTheme baseColor={SKELETON_BASE} highlightColor={SKELETON_HIGHLIGHT}>
      <div role="status" aria-busy="true" aria-label={label} className={RAIL}>
        {skeletonKeys.map((key) => (
          <ActivityEntrySkeleton key={key} />
        ))}
      </div>
    </SkeletonTheme>
  );
}

function Message({
  title,
  body,
  action,
  role,
}: {
  title: string;
  body?: string;
  action?: { label: string; onClick: () => void };
  role?: "alert";
}) {
  return (
    <div role={role} className="px-4 py-12 text-center">
      <p className="text-theme-sm font-medium text-gray-800 dark:text-white/90">
        {title}
      </p>
      {body && (
        <p className="mx-auto mt-1 max-w-sm text-theme-xs text-gray-500 dark:text-gray-400">
          {body}
        </p>
      )}
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className={`mt-3 rounded text-theme-sm font-medium text-primary hover:underline ${fieldFocus}`}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Entry                                                                     */
/* -------------------------------------------------------------------------- */

/*
 * Reading order, one sentence per entry:
 *   1. WHO + WHAT   "Maria Cruz routed this document to [Engineering Division]"
 *   2. WHEN         "Main office · 8:14 AM"   (the date is in the day header)
 *   3. DETAIL       notice of action / action taken
 *
 * Type scale (two steps only):
 *   text-theme-sm  primary   the sentence, the detail text
 *   text-theme-xs  meta      time, office, labels
 */

/**
 * One activity as a single readable sentence. Renders an `<li>`, so use it
 * inside an `<ol>` that has a left border: that border is the timeline rail,
 * and the marker sits on it.
 */
function ActivityEntry({ activity }: { activity: IncomingDocumentActivity }) {
  const visual = EVENT_VISUAL[activity.activity_type] ?? FALLBACK_VISUAL;
  const Icon = visual.icon;
  const metadata = activity.metadata ?? {};

  const isStatus = activity.activity_type === IncomingDocumentActivityType.STATUS_UPDATED;
  const parts = isStatus ? null : describe(activity);
  const isAssignment = activity.activity_type.startsWith("ASSIGNMENT_");

  const toStatusKey = toStatus(metadata.newStatus);

  const actor = activity.actor_name ? (
    <span className="font-medium text-gray-800 dark:text-white/90">
      {activity.actor_name}
    </span>
  ) : (
    <span className="italic text-gray-500 dark:text-gray-400">An unknown user</span>
  );

  // Known types write "Actor verb target"; unknown types show the backend's
  // own description, with the actor moved to the meta line.
  const isKnown = isStatus || parts !== null;

  return (
    <li className="relative pb-5 pl-6 last:pb-0 sm:pl-7">
      <span aria-hidden="true" className={`${MARKER_BASE} ${visual.tone}`}>
        <Icon className="h-3 w-3" />
      </span>

      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-theme-sm">
        {isStatus ? (
          <>
            {actor}
            <span className="text-gray-500 dark:text-gray-400">changed status from</span>
            <span className="text-gray-700 dark:text-gray-300">
              {statusLabel(metadata.previousStatus)}
            </span>
            <span className="text-gray-500 dark:text-gray-400">to</span>
            <span
              className={`font-semibold ${
                toStatusKey
                  ? STATUS_TEXT[toStatusKey]
                  : "text-gray-800 dark:text-white/90"
              }`}
            >
              {statusLabel(metadata.newStatus)}
            </span>
          </>
        ) : parts ? (
          <>
            {actor}
            <span className="text-gray-500 dark:text-gray-400">{parts.verb}</span>
            {parts.target && (
              <span className="font-semibold text-gray-800 dark:text-white/90">
                {parts.target}
              </span>
            )}
          </>
        ) : (
          <span className="text-gray-700 dark:text-gray-300">{activity.description}</span>
        )}
      </div>

      <p className="mt-1 wrap-break-word text-theme-xs text-gray-500 dark:text-gray-400">
        {!isKnown && activity.actor_name && <>by {activity.actor_name} · </>}
        {isAssignment && metadata.officeType && (
          <>{metadata.officeType === "MAIN" ? "Main office" : "Division"} · </>
        )}
        <time
          dateTime={activity.created_at}
          title={formatDateTime(activity.created_at)}
          className="tabular-nums"
        >
          {timeFormat.format(new Date(activity.created_at))}
        </time>
      </p>

      {metadata.noticeOfAction && (
        <Detail label="Notice of action">
          <p className="wrap-break-word whitespace-pre-line text-theme-sm text-gray-600 dark:text-gray-300">
            {metadata.noticeOfAction}
          </p>
        </Detail>
      )}

      {metadata.actionTaken && (
        <Detail label="Action taken">
          <ExpandableText text={metadata.actionTaken} />
        </Detail>
      )}
    </li>
  );
}

/**
 * Same shape as ActivityEntry (including the rail marker) so the layout
 * doesn't jump when data arrives.
 */
function ActivityEntrySkeleton() {
  return (
    <div className="relative space-y-1 pb-5 pl-6 last:pb-0 sm:pl-7">
      <span
        aria-hidden="true"
        className={`${MARKER_BASE} bg-gray-200 dark:bg-white/10`}
      />
      <Skeleton width="70%" height={20} />
      <Skeleton width={120} height={16} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Tab                                                                       */
/* -------------------------------------------------------------------------- */

export default function ActivityTab({
  incomingDocumentId,
  maxListHeight = "560px",
}: ActivityTabProps) {
  const {
    query,
    items,
    groups,
    hasMore,
    isLoadingMore,
    loadMoreFailed,
    loadMore,
    scrollRef,
    sentinelRef,
    fullError,
    showFooter,
    countLabel,
  } = useActivityTab(incomingDocumentId);

  let content: ReactNode;
  if (query.isLoading) {
    content = <ListSkeleton rows={4} label="Loading activity" />;
  } else if (fullError) {
    content = (
      <Message
        role="alert"
        title="Couldn't load the activity."
        action={{ label: "Retry", onClick: () => void query.refetch() }}
      />
    );
  } else if (items.length === 0) {
    content = (
      <Message
        title="No activity yet"
        body="Status changes, routing, and assignment updates will be recorded here."
      />
    );
  } else {
    content = (
      <>
        {/* One group per day. The sticky day header keeps the date in view while
            the entries under it scroll; each entry only shows its time. Each
            day's list is named by its header, so a screen reader announces
            "Today, list, 3 items" instead of an unnamed list. */}
        <ol aria-label="Activity by day">
          {groups.map((group) => {
            const headingId = `activity-day-${group.key}`;
            return (
              <li key={group.key}>
                <h3
                  id={headingId}
                  className="sticky top-0 z-10 border-b border-gray-100 bg-gray-50 px-4 py-2 text-theme-xs font-semibold uppercase tracking-wide text-gray-500 dark:border-white/5 dark:bg-gray-900 dark:text-gray-400 sm:px-6"
                >
                  {group.label}
                </h3>
                <ol aria-labelledby={headingId} className={RAIL}>
                  {group.entries.map((activity) => (
                    <ActivityEntry key={activity.id} activity={activity} />
                  ))}
                </ol>
              </li>
            );
          })}
        </ol>

        {/* End of history: tells the reader they've reached the first event. */}
        {!hasMore && !isLoadingMore && (
          <p className="px-4 py-4 text-center text-theme-xs text-gray-400 dark:text-gray-500 sm:px-6">
            Start of history
          </p>
        )}

        {/* Reaching this element loads the next page. */}
        <div ref={sentinelRef} className="h-px" aria-hidden="true" />

        {isLoadingMore && (
          <div className="border-t border-gray-200 dark:border-white/8">
            <ListSkeleton rows={2} label="Loading more activity" />
          </div>
        )}

        {loadMoreFailed && (
          <div className="flex flex-col items-center gap-2 border-t border-gray-200 p-4 dark:border-white/8">
            <p role="alert" className="text-theme-xs text-error-600 dark:text-error-400">
              Couldn't load more activity.
            </p>
            <button type="button" onClick={loadMore} className={secondaryButton}>
              Try again
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <section className="space-y-4" aria-label="Activity">
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-white/8 dark:bg-white/3">
        <div className="border-b border-gray-200 p-4 dark:border-white/8">
          <p className="text-theme-sm text-gray-500 dark:text-gray-400">
            Everything that happened to this document: status changes, routing, and
            assignments. Newest first, grouped by day.
          </p>
        </div>

        {/*
          Scroll area: fixed height (same as the other tabs), thin scrollbar.
          Focusable so keyboard users can scroll it.
        */}
        {/* biome-ignore lint/a11y/useSemanticElements: scroll container is typed as HTMLDivElement by useInfiniteScrollSentinel. */}
        <div
          ref={scrollRef}
          role="region"
          aria-label="Activity list"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be keyboard-focusable (WCAG 2.1.1).
          tabIndex={0}
          className={`overflow-y-auto ${THIN_SCROLLBAR} ${fieldFocus}`}
          style={{ height: maxListHeight, overflowAnchor: "none" }}
        >
          {content}
        </div>

        {showFooter && (
          <div
            aria-live="polite"
            aria-busy={isLoadingMore}
            className="border-t border-gray-200 px-4 py-3 text-theme-xs text-gray-500 dark:border-white/8 dark:text-gray-400"
          >
            {isLoadingMore ? (
              "Loading more…"
            ) : (
              <>
                Showing{" "}
                <span className="font-medium text-gray-700 dark:text-gray-300">
                  {items.length}
                  {hasMore ? "+" : ""}
                </span>{" "}
                {countLabel}
                {!hasMore && " (all loaded)"}
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
