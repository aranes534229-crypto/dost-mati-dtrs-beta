import CursorPaginationBar from "../../../../components/tables/CursorPaginationBar";
import PaginatedTableShell from "../../../../components/tables/PaginatedTableShell";
import type { TableShellColumn } from "../../../../components/tables/TableShell";
import { PAGE_SIZE_OPTIONS } from "../constants";
import { useDocumentAuditsTable } from "../hooks/use-document-audits-table";
import type { DocumentAudit } from "../types/document-audit.types";
import { formatAuditTimestamp } from "../utils/format-audit";
import { DirectionBadge, EventBadge, RolePill } from "./DocumentAuditBadges";
import DocumentAuditFilters from "./DocumentAuditFilters";

interface DocumentAuditTableProps {
  maxTableHeight?: string;
}

function ActorCell({ audit }: { audit: DocumentAudit }) {
  if (!audit.actor) {
    return (
      <span className="text-theme-sm italic text-gray-400 dark:text-gray-500">
        System
      </span>
    );
  }
  const { full_name, position, role } = audit.actor;
  return (
    <div className="flex flex-col items-start gap-0.5">
      <span className="text-theme-sm font-medium text-gray-800 dark:text-white/90 whitespace-nowrap">
        {full_name}
      </span>
      {position && (
        <span className="text-theme-xs text-gray-400 dark:text-gray-500 whitespace-nowrap">
          {position}
        </span>
      )}
      <RolePill role={role} />
    </div>
  );
}

export default function DocumentAuditTable({
  maxTableHeight = "560px",
}: DocumentAuditTableProps = {}) {
  const {
    audits,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
    search,
    setSearch,
    direction,
    setDirection,
    event,
    setEvent,
    hasFilters,
    clearFilters,
    pageIndex,
    pageSize,
    setPageSize,
    hasPrevious,
    hasNext,
    goFirst,
    goPrevious,
    goNext,
    desktopScrollRef,
  } = useDocumentAuditsTable();

  const columns: TableShellColumn<DocumentAudit>[] = [
    {
      label: "Timestamp",
      width: "w-44",
      withSubline: true,
      render: (row) => {
        const ts = formatAuditTimestamp(row.created_at);
        return (
          <time dateTime={row.created_at} title={ts.full} className="block">
            <span className="block text-theme-sm text-gray-800 dark:text-white/90 whitespace-nowrap">
              {ts.date}
            </span>
            <span className="block text-theme-xs text-gray-400 dark:text-gray-500 mt-0.5 whitespace-nowrap">
              {ts.time}
            </span>
          </time>
        );
      },
    },
    {
      label: "Tracking Code",
      width: "w-36",
      render: (row) => (
        <span className="font-mono font-medium text-primary text-theme-sm dark:text-secondary whitespace-nowrap">
          {row.tracking_code}
        </span>
      ),
    },
    {
      label: "Direction",
      width: "w-28",
      render: (row) => <DirectionBadge direction={row.direction} />,
    },
    {
      label: "Subject",
      width: "w-64",
      render: (row) => (
        <span
          className="block truncate max-w-[320px] text-gray-800 text-theme-sm dark:text-white/90"
          title={row.subject}
        >
          {row.subject}
        </span>
      ),
    },
    {
      label: "Event",
      width: "w-40",
      render: (row) => <EventBadge event={row.event} />,
    },
    {
      label: "Actor",
      width: "w-52",
      withSubline: true,
      render: (row) => <ActorCell audit={row} />,
    },
  ];

  const renderFooter = () => (
    <CursorPaginationBar
      pageIndex={pageIndex}
      pageSize={pageSize}
      pageSizeOptions={PAGE_SIZE_OPTIONS}
      onPageSizeChange={setPageSize}
      rowCount={audits.length}
      hasPrevious={hasPrevious}
      hasNext={hasNext}
      onFirst={goFirst}
      onPrevious={goPrevious}
      onNext={goNext}
      isFetching={isFetching}
      entityName="audit records"
    />
  );

  return (
    <PaginatedTableShell<DocumentAudit>
      columns={columns}
      data={audits}
      isLoading={isLoading}
      isFetching={isFetching}
      isError={isError}
      error={error}
      onRetry={() => void refetch()}
      entityName="audit records"
      emptyMessage={
        hasFilters ? "No audit records match your filters." : "No audit records yet."
      }
      getRowKey={(row) => row.id}
      desktopScrollRef={desktopScrollRef}
      maxTableHeight={maxTableHeight}
      renderToolbar={() => (
        <DocumentAuditFilters
          search={search}
          onSearchChange={setSearch}
          direction={direction}
          onDirectionChange={setDirection}
          event={event}
          onEventChange={setEvent}
          hasFilters={hasFilters}
          onClear={clearFilters}
        />
      )}
      renderFooter={renderFooter}
      renderMobileCard={(row) => {
        const ts = formatAuditTimestamp(row.created_at);
        return (
          <div
            key={row.id}
            className="rounded-xl border border-gray-200 bg-white dark:border-white/[0.08] dark:bg-white/[0.03] p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono text-theme-xs font-medium text-primary dark:text-secondary">
                  {row.tracking_code}
                </p>
                <p className="mt-0.5 text-theme-sm font-semibold text-gray-800 dark:text-white/90 leading-snug wrap-break-word">
                  {row.subject}
                </p>
              </div>
              <EventBadge event={row.event} />
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <div>
                <p className="text-theme-xs text-gray-400 dark:text-gray-500 font-medium uppercase tracking-wide">
                  Timestamp
                </p>
                <time
                  dateTime={row.created_at}
                  title={ts.full}
                  className="block mt-0.5 text-theme-xs text-gray-700 dark:text-gray-300"
                >
                  {ts.date}
                  <br />
                  <span className="text-gray-400 dark:text-gray-500">{ts.time}</span>
                </time>
              </div>
              <div>
                <p className="text-theme-xs text-gray-400 dark:text-gray-500 font-medium uppercase tracking-wide">
                  Direction
                </p>
                <div className="mt-1">
                  <DirectionBadge direction={row.direction} />
                </div>
              </div>
              <div className="col-span-2">
                <p className="text-theme-xs text-gray-400 dark:text-gray-500 font-medium uppercase tracking-wide">
                  Actor
                </p>
                <div className="mt-1">
                  <ActorCell audit={row} />
                </div>
              </div>
            </div>
          </div>
        );
      }}
    />
  );
}
