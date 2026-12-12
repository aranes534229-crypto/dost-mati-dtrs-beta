import Skeleton from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css"; // remove if you already import this globally

/**
 * react-loading-skeleton reads these CSS variables, so light and dark mode
 * are handled with Tailwind classes instead of a SkeletonTheme.
 */
const SKELETON_COLORS =
  "[--base-color:#f3f4f6] [--highlight-color:#f9fafb] dark:[--base-color:rgba(255,255,255,0.06)] dark:[--highlight-color:rgba(255,255,255,0.12)]";

/** Varied widths so the placeholders don't look like a repeating pattern. */
const TITLE_WIDTHS = ["58%", "46%", "64%", "52%", "60%"];
const MESSAGE_WIDTHS = ["82%", "70%", "90%", "76%", "86%"];
const CODE_WIDTHS = [128, 112, 136, 120, 124];

function NotificationItemSkeleton({ index }: { index: number }) {
  return (
    <li
      aria-hidden="true"
      className="rounded-xl border border-gray-100 bg-white dark:border-white/[0.05] dark:bg-white/[0.02]"
    >
      <div className="flex items-start gap-3 py-3.5 pl-4 pr-3">
        {/* Icon */}
        <div className="mt-0.5 h-5 w-5 shrink-0">
          <Skeleton circle width={20} height={20} containerClassName="flex" />
        </div>

        <div className="min-w-0 flex-1">
          {/* Title + time */}
          <div className="flex h-5 items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <Skeleton
                width={TITLE_WIDTHS[index % TITLE_WIDTHS.length]}
                height={14}
                containerClassName="flex"
              />
            </div>
            <div className="shrink-0">
              <Skeleton width={48} height={12} containerClassName="flex" />
            </div>
          </div>

          {/* Message (two lines) */}
          <div className="mt-0.5 space-y-0">
            <div className="flex h-5 items-center">
              <Skeleton width="100%" height={12} containerClassName="flex w-full" />
            </div>
            <div className="flex h-5 items-center">
              <Skeleton
                width={MESSAGE_WIDTHS[index % MESSAGE_WIDTHS.length]}
                height={12}
                containerClassName="flex w-full"
              />
            </div>
          </div>

          {/* Tracking code + Details */}
          <div className="mt-2 flex h-6 items-center justify-between gap-3">
            <Skeleton
              width={CODE_WIDTHS[index % CODE_WIDTHS.length]}
              height={12}
              containerClassName="flex"
            />
            <Skeleton width={52} height={12} containerClassName="flex" />
          </div>
        </div>
      </div>
    </li>
  );
}

/** Initial load: a day header followed by a few rows. */
export function NotificationListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading notifications" className={SKELETON_COLORS}>
      <div aria-hidden="true" className="mb-2 py-1.5">
        <Skeleton width={72} height={12} containerClassName="flex" />
      </div>
      <ul className="space-y-2">
        {Array.from({ length: count }).map((_, index) => (
          <NotificationItemSkeleton key={index} index={index} />
        ))}
      </ul>
    </div>
  );
}

/** Shown at the bottom of the list while the next page is loading. */
export function NotificationMoreSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading more notifications"
      className={SKELETON_COLORS}
    >
      <ul className="space-y-2">
        {Array.from({ length: count }).map((_, index) => (
          <NotificationItemSkeleton key={index} index={index + 2} />
        ))}
      </ul>
    </div>
  );
}
