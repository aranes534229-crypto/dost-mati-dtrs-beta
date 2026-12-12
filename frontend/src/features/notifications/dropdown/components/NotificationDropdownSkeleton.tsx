import Skeleton from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css"; // remove if you already import this globally

const SKELETON_COLORS =
  "[--base-color:#f3f4f6] [--highlight-color:#f9fafb] dark:[--base-color:rgba(255,255,255,0.06)] dark:[--highlight-color:rgba(255,255,255,0.12)]";

const MESSAGE_WIDTHS = ["88%", "76%", "92%", "70%", "84%"];

export default function NotificationDropdownSkeleton({ count = 5 }: { count?: number }) {
  return (
    <ul
      role="status"
      aria-label="Loading notifications"
      className={`flex flex-col gap-1 ${SKELETON_COLORS}`}
    >
      {Array.from({ length: count }).map((_, index) => (
        <li key={index} aria-hidden="true" className="flex gap-3 px-3 py-2.5">
          {/* Icon */}
          <div className="mt-0.5 h-5 w-5 shrink-0">
            <Skeleton circle width={20} height={20} containerClassName="flex" />
          </div>

          <div className="min-w-0 flex-1">
            {/* Message (two lines) */}
            <Skeleton width="100%" height={12} containerClassName="flex w-full" />
            <Skeleton
              width={MESSAGE_WIDTHS[index % MESSAGE_WIDTHS.length]}
              height={12}
              containerClassName="mt-1 flex w-full"
            />
            {/* Time */}
            <Skeleton width={56} height={10} containerClassName="mt-2 flex" />
          </div>
        </li>
      ))}
    </ul>
  );
}
