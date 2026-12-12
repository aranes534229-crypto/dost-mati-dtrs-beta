import { ChevronLeft, ChevronRight, ChevronsLeft, Loader2 } from "lucide-react";

interface CursorPaginationBarProps {
  /** Zero-based index of the current page. */
  pageIndex: number;
  pageSize: number;
  pageSizeOptions: readonly number[];
  onPageSizeChange: (size: number) => void;
  /** Rows on the current page. */
  rowCount: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onFirst: () => void;
  onPrevious: () => void;
  onNext: () => void;
  isFetching?: boolean;
  entityName: string;
}

const SELECT_CLASS =
  "px-2 py-1.5 text-theme-xs rounded-lg border border-gray-200 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary dark:border-white/8 dark:bg-white/3 dark:text-gray-200 dark:scheme-dark transition";

const NAV_BUTTON_CLASS =
  "inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 text-theme-xs font-medium text-gray-600 transition-colors hover:bg-gray-50 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-gray-600 dark:border-white/8 dark:bg-white/3 dark:text-gray-300 dark:hover:bg-white/6 dark:disabled:hover:bg-white/3";

export default function CursorPaginationBar({
  pageIndex,
  pageSize,
  pageSizeOptions,
  onPageSizeChange,
  rowCount,
  hasPrevious,
  hasNext,
  onFirst,
  onPrevious,
  onNext,
  isFetching = false,
  entityName,
}: CursorPaginationBarProps) {
  const rangeStart = rowCount === 0 ? 0 : pageIndex * pageSize + 1;
  const rangeEnd = pageIndex * pageSize + rowCount;

  return (
    <div className="flex flex-col gap-3 px-4 py-3 border-t border-gray-100 dark:border-white/[0.05] sm:flex-row sm:items-center sm:justify-between">
      {/* ── Left: range + rows per page ── */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-theme-xs text-gray-400 dark:text-gray-500" aria-live="polite">
          {rowCount === 0 ? (
            <>No {entityName}</>
          ) : (
            <>
              Showing{" "}
              <span className="font-medium text-gray-600 dark:text-gray-300">
                {rangeStart}–{rangeEnd}
              </span>
              {!hasNext && " (end of results)"}
            </>
          )}
        </p>

        <label className="flex items-center gap-2 text-theme-xs text-gray-400 dark:text-gray-500">
          Rows per page
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className={SELECT_CLASS}
            aria-label="Rows per page"
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* ── Right: navigation ── */}
      <nav
        className="flex items-center justify-between gap-2 sm:justify-end"
        aria-label="Pagination"
      >
        <span className="flex items-center gap-1.5 text-theme-xs text-gray-500 dark:text-gray-400 sm:mr-2">
          {isFetching && (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          )}
          Page{" "}
          <span className="font-medium text-gray-700 dark:text-gray-200">
            {pageIndex + 1}
          </span>
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onFirst}
            disabled={!hasPrevious}
            className={NAV_BUTTON_CLASS}
            aria-label="Go to first page"
            title="First page"
          >
            <ChevronsLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onPrevious}
            disabled={!hasPrevious}
            className={NAV_BUTTON_CLASS}
            aria-label="Go to previous page"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Previous</span>
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={!hasNext}
            className={NAV_BUTTON_CLASS}
            aria-label="Go to next page"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </nav>
    </div>
  );
}
