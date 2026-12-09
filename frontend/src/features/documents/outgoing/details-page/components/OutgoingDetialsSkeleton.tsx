import Skeleton from "react-loading-skeleton";
import { BODY_GRID, FILE_AREA } from "../layout";

const CARD =
  "rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03] sm:p-5";

/** Mirrors the real layout (same grid, same caps), so nothing jumps on load. */
export default function OutgoingDetailsSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading document details"
      className="flex min-h-0 flex-1 flex-col gap-4"
    >
      {/* Header: back link / code / badge, then subject */}
      <div className="shrink-0 space-y-2">
        <div className="flex items-center gap-3">
          <Skeleton width={140} height={16} />
          <Skeleton width={96} height={16} />
          <Skeleton width={72} height={22} borderRadius={999} />
        </div>
        <Skeleton width={360} height={24} containerClassName="block max-w-full" />
      </div>

      {/* Workflow strip */}
      <div className={`${CARD} shrink-0 !py-3`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 items-center gap-3 sm:max-w-xl">
            <Skeleton circle width={24} height={24} />
            <Skeleton width={72} height={14} />
            <Skeleton height={2} containerClassName="block flex-1" />
            <Skeleton circle width={24} height={24} />
            <Skeleton height={2} containerClassName="block flex-1" />
            <Skeleton circle width={24} height={24} />
          </div>
          <Skeleton width={152} height={38} borderRadius={8} />
        </div>
      </div>

      <div className={BODY_GRID}>
        {/* Details panel */}
        <div className={`${CARD} flex min-h-0 flex-col xl:col-start-2 xl:row-start-1`}>
          <Skeleton width={72} height={20} containerClassName="mb-4 block" />
          <div className="grid grid-cols-2 gap-4">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton width={80} height={12} />
                <Skeleton width="75%" height={16} />
              </div>
            ))}
          </div>
          <div className="mt-5 space-y-2 border-t border-gray-100 pt-4 dark:border-gray-800">
            <Skeleton width={64} height={12} />
            <Skeleton count={3} height={14} />
            <Skeleton width="60%" height={14} />
          </div>
        </div>

        {/* PDF area: toolbar strip + page body, same cell and cap as the real preview */}
        <div
          className={`${FILE_AREA} flex flex-col overflow-hidden rounded-xl border border-gray-200 dark:border-white/8`}
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-gray-200 bg-gray-50 px-3 py-2 dark:border-white/8 dark:bg-white/3">
            <Skeleton width={160} height={14} />
            <Skeleton width={56} height={16} />
          </div>
          <div className="relative min-h-0 flex-1 bg-gray-100 dark:bg-gray-900">
            <Skeleton
              borderRadius={4}
              className="h-full"
              containerClassName="absolute inset-0 block p-3"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
