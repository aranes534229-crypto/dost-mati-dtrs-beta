import { type ReactNode, useEffect, useRef } from "react";
import { THIN_SCROLLBAR } from "../../contant/ThinScrollBar";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../ui/table";
import MobileCardSkeleton from "./Skeleton/MobileCardSkeleton";
import TableSkeleton from "./Skeleton/TableSkeleton";
import type { TableShellColumn } from "./TableShell";

export interface PaginatedTableShellProps<T> {
  columns: TableShellColumn<T>[];
  data: T[];
  /** First load only (no data yet). */
  isLoading: boolean;
  /** Any in-flight request, including page changes. Dims the rows. */
  isFetching: boolean;
  isError: boolean;
  error: unknown;
  onRetry?: () => void;
  entityName: string;
  emptyMessage: string;
  getRowKey: (item: T, index: number) => string | number;
  getRowClassName?: (item: T) => string;
  /** Fixed height of the desktop scroll area. */
  maxTableHeight?: string;
  /** Fixed height of the mobile card list. */
  maxMobileHeight?: string;
  mobileSkeletonCount?: number;
  tableSkeletonRows?: number;
  renderToolbar: () => ReactNode;
  renderMobileCard: (item: T, index: number) => ReactNode;
  /** Pagination bar. Rendered inside the card on both mobile and desktop. */
  renderFooter: () => ReactNode;
}

export default function PaginatedTableShell<T>({
  columns,
  data,
  isLoading,
  isFetching,
  isError,
  error,
  onRetry,
  entityName,
  emptyMessage,
  getRowKey,
  getRowClassName,
  maxTableHeight = "560px",
  maxMobileHeight = "520px",
  mobileSkeletonCount = 5,
  tableSkeletonRows = 8,
  renderToolbar,
  renderMobileCard,
  renderFooter,
}: PaginatedTableShellProps<T>) {
  const isRefreshing = isFetching && !isLoading;

  const mobileScrollRef = useRef<HTMLDivElement | null>(null);
  const desktopScrollRef = useRef<HTMLDivElement | null>(null);

  // Back to the top whenever a different set of rows arrives (new page or
  // new filters). Structural sharing keeps `data` referentially stable on a
  // background refetch with identical results, so those don't jump the scroll.
  const lastData = useRef(data);
  useEffect(() => {
    if (lastData.current === data) return;
    lastData.current = data;
    mobileScrollRef.current?.scrollTo({ top: 0 });
    desktopScrollRef.current?.scrollTo({ top: 0 });
  }, [data]);

  return (
    <div className="space-y-4">
      {/* ── Toolbar ── */}
      {renderToolbar()}

      {/* ── Loading state (first load only) ── */}
      {isLoading && (
        <>
          <div className="md:hidden">
            <MobileCardSkeleton maxHeight={maxMobileHeight} count={mobileSkeletonCount} />
          </div>
          <TableSkeleton
            maxHeight={maxTableHeight}
            scrollbarClassName={THIN_SCROLLBAR}
            columns={columns}
            rows={tableSkeletonRows}
          />
        </>
      )}

      {/* ── Error state ── */}
      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 dark:border-red-900/40 dark:bg-red-900/10 px-5 py-10 text-center text-red-600 text-theme-sm"
        >
          Failed to load {entityName}
          {error instanceof Error ? `: ${error.message}` : "."}
          {onRetry && (
            <div className="mt-3">
              <button
                type="button"
                onClick={onRetry}
                className="px-3 py-1.5 text-theme-xs font-medium rounded-lg border border-red-300 hover:bg-red-100 dark:border-red-800 dark:hover:bg-red-900/30 transition-colors"
              >
                Try again
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── Data ── */}
      {!isLoading && !isError && (
        <>
          {/* ── Mobile cards (< md) ── */}
          <div className="md:hidden rounded-xl border border-gray-200 bg-white dark:border-white/[0.08] dark:bg-white/[0.03] overflow-hidden">
            <div
              ref={mobileScrollRef}
              className={`overflow-y-auto space-y-3 p-3 transition-opacity ${THIN_SCROLLBAR} ${
                isRefreshing ? "opacity-60" : "opacity-100"
              }`}
              style={{ height: maxMobileHeight, overflowAnchor: "none" }}
              aria-busy={isRefreshing}
            >
              {data.length === 0 ? (
                <div className="px-2 py-10 text-center text-gray-400 text-theme-sm">
                  {emptyMessage}
                </div>
              ) : (
                data.map((item, index) => renderMobileCard(item, index))
              )}
            </div>
            {renderFooter()}
          </div>

          {/* ── Desktop table (≥ md) ── */}
          <div className="hidden md:flex md:flex-col rounded-xl border border-gray-200 bg-white dark:border-white/[0.05] dark:bg-white/[0.03] overflow-hidden">
            <div className="w-full overflow-x-auto">
              <div
                ref={desktopScrollRef}
                className={`overflow-y-auto transition-opacity ${THIN_SCROLLBAR} ${
                  isRefreshing ? "opacity-60" : "opacity-100"
                }`}
                style={{ height: maxTableHeight, overflowAnchor: "none" }}
                aria-busy={isRefreshing}
              >
                <Table>
                  <TableHeader className="dark:border-white/[0.05] sticky top-0 z-10 bg-[#f1f5f9] dark:bg-gray-900">
                    <TableRow>
                      {columns.map((col) => (
                        <TableCell
                          key={col.label}
                          isHeader
                          className="px-4 py-3 font-semibold text-primary text-start text-theme-xs dark:text-gray-300 whitespace-nowrap"
                        >
                          {col.label}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHeader>

                  <TableBody className="dark:divide-white/[0.05]">
                    {data.length === 0 ? (
                      <tr>
                        <td
                          colSpan={columns.length}
                          className="px-5 py-10 text-center text-gray-400 text-theme-sm"
                        >
                          {emptyMessage}
                        </td>
                      </tr>
                    ) : (
                      data.map((item, index) => (
                        <TableRow
                          key={getRowKey(item, index)}
                          className={`hover:bg-gray-50/60 dark:hover:bg-white/[0.02] transition-colors ${
                            getRowClassName?.(item) ?? ""
                          }`}
                        >
                          {columns.map((col) => {
                            const extra =
                              typeof col.cellClassName === "function"
                                ? col.cellClassName(item)
                                : (col.cellClassName ?? "");
                            return (
                              <TableCell key={col.label} className={`px-4 py-3 ${extra}`}>
                                {col.render(item, index)}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>

            {renderFooter()}
          </div>
        </>
      )}
    </div>
  );
}
