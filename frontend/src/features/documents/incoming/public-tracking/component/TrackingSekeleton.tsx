import Skeleton from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";

const card = "rounded-2xl border border-gray-100 bg-white p-4 shadow-theme-xs sm:p-5";

export default function TrackingSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading document status">
      {/* Status banner */}
      <div className={`${card} flex items-start gap-3`}>
        <Skeleton circle width={40} height={40} />
        <div className="flex-1">
          <Skeleton width={90} height={12} />
          <Skeleton width="75%" height={20} className="mt-1" />
          <Skeleton count={2} height={12} className="mt-1" />
        </div>
      </div>

      {/* Progress tracker */}
      <div className={`${card} flex justify-between`}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-2">
            <Skeleton circle width={28} height={28} />
            <Skeleton width={48} height={10} />
          </div>
        ))}
      </div>

      {/* Same two-column grid as the real content */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          {/* Document */}
          <div className={card}>
            <Skeleton width={60} height={10} />
            <Skeleton width="85%" height={18} className="mt-1" />
            <Skeleton width="45%" height={12} className="mt-2" />
          </div>

          {/* Details */}
          <div className={`${card} space-y-4`}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i}>
                <Skeleton width={80} height={10} />
                <Skeleton width="65%" height={14} className="mt-1" />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          {/* Updates */}
          <div className={card}>
            <Skeleton width={140} height={14} />
            <div className="mt-4 flex gap-3">
              <Skeleton circle width={16} height={16} />
              <div className="flex-1">
                <Skeleton width={110} height={14} />
                <Skeleton width="80%" height={12} className="mt-2" />
                <Skeleton width={90} height={10} className="mt-2" />
              </div>
            </div>
            <Skeleton height={36} className="mt-4" borderRadius={8} />
          </div>
        </div>
      </div>
    </div>
  );
}
