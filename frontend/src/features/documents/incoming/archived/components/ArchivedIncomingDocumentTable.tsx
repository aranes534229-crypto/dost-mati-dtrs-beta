import { Eye, RotateCcw, Trash2 } from "lucide-react";
import TableShell, {
  type TableShellColumn,
} from "../../../../../components/tables/TableShell";
import KebabMenu from "../../../../../components/ui/kebab-menu/KebabMenu";
import type { TableShellProp } from "../../../../../type/table-shell-prop";
import { useArchivedIncomingDocumentsTable } from "../hooks/use-archived-incoming-document-table";
import type { ArchivedIncomingDocumentRow } from "../types/archived-incoming-document-row.type";
import ArchivedIncomingDocumentFilters from "./ArchivedIncomingDocumentFilters";
import ArchivedIncomingDocumentDetailsModal from "./modal/ArchivedIncomingDocumentDetailsModal";
import DeleteArchivedIncomingDocumentModal from "./modal/DeleteArchivedIncomingDocumentModal";
import RestoreArchivedIncomingDocumentModal from "./modal/RestoreArchivedIncomingDocumentModal";

export default function ArchivedIncomingDocumentTable({
  maxTableHeight = "560px",
  maxMobileHeight = "520px",
}: TableShellProp = {}) {
  const {
    isLoading,
    isError,
    error,
    documents,
    hasFilters,
    clearFilters,
    search,
    setSearch,
    sort,
    setSort,
    hasNextPage,
    isFetchingNextPage,
    mobileScrollRef,
    mobileSentinelRef,
    desktopScrollRef,
    desktopSentinelRef,
    viewTarget,
    setViewTarget,
    restoreTarget,
    setRestoreTarget,
    deleteTarget,
    setDeleteTarget,
  } = useArchivedIncomingDocumentsTable();

  const rowActions = (row: ArchivedIncomingDocumentRow) => [
    {
      label: "View Details",
      icon: <Eye className="h-4 w-4" />,
      handler: () => setViewTarget(row),
    },
    {
      label: "Restore",
      icon: <RotateCcw className="h-4 w-4" />,
      handler: () => setRestoreTarget(row),
    },
    {
      label: "Delete",
      icon: <Trash2 className="h-4 w-4" />,
      handler: () => setDeleteTarget(row),
      danger: true,
    },
  ];

  const columns: TableShellColumn<ArchivedIncomingDocumentRow>[] = [
    {
      label: "Tracking No.",
      width: "w-28",
      render: (row) => (
        <span className="font-medium text-primary text-theme-sm dark:text-secondary whitespace-nowrap">
          {row.trackingNo}
        </span>
      ),
    },
    {
      label: "Subject",
      width: "w-56",
      withSubline: true,
      render: (row) => (
        <>
          <span
            className="block truncate max-w-[320px] text-gray-800 text-theme-sm dark:text-white/90"
            title={row.subject}
          >
            {row.subject}
          </span>
          <span
            className="block truncate max-w-[320px] text-gray-400 text-theme-xs dark:text-gray-500 mt-0.5"
            title={row.documentFrom}
          >
            {row.documentFrom}
          </span>
        </>
      ),
    },
    {
      label: "Archived",
      width: "w-40",
      withSubline: true,
      render: (row) => (
        <>
          <span className="block text-gray-800 text-theme-sm dark:text-white/90 whitespace-nowrap">
            {row.archivedAt}
          </span>
          <span className="block text-gray-400 text-theme-xs dark:text-gray-500 mt-0.5 whitespace-nowrap">
            {row.archivedByName}
            {row.archivedByPosition ? ` · ${row.archivedByPosition}` : ""}
          </span>
        </>
      ),
    },
    {
      label: "Date Received",
      width: "w-24",
      render: (row) => (
        <span className="text-gray-500 text-theme-sm dark:text-gray-400 whitespace-nowrap">
          {row.dateReceived}
        </span>
      ),
    },
    {
      label: "Action",
      width: "w-6",
      render: (row) => <KebabMenu actions={rowActions(row)} />,
    },
  ];

  return (
    <>
      <TableShell<ArchivedIncomingDocumentRow>
        columns={columns}
        data={documents}
        isLoading={isLoading}
        isError={isError}
        error={error}
        entityName="archived documents"
        emptyMessage="No archived documents match your filters."
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        mobileScrollRef={mobileScrollRef}
        mobileSentinelRef={mobileSentinelRef}
        desktopScrollRef={desktopScrollRef}
        desktopSentinelRef={desktopSentinelRef}
        maxTableHeight={maxTableHeight}
        maxMobileHeight={maxMobileHeight}
        getRowKey={(row) => row.id}
        renderToolbar={() => (
          <ArchivedIncomingDocumentFilters
            search={search}
            onSearchChange={setSearch}
            sort={sort}
            onSortChange={setSort}
            hasFilters={hasFilters}
            onClear={clearFilters}
          />
        )}
        renderMobileCard={(row) => (
          <div
            key={row.id}
            className="rounded-xl border border-gray-200 bg-white dark:border-white/[0.08] dark:bg-white/[0.03] p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-theme-xs font-medium text-primary dark:text-secondary">
                  {row.trackingNo}
                </p>
                <p className="mt-0.5 text-theme-sm font-semibold text-gray-800 dark:text-white/90 leading-snug wrap-break-word">
                  {row.subject}
                </p>
                <p className="text-theme-xs text-gray-400 dark:text-gray-500 mt-0.5 wrap-break-word">
                  {row.documentFrom}
                </p>
              </div>
              <KebabMenu actions={rowActions(row)} />
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              <div>
                <p className="text-theme-xs text-gray-400 dark:text-gray-500 font-medium uppercase tracking-wide">
                  Archived
                </p>
                <p className="text-theme-xs text-gray-700 dark:text-gray-300 mt-0.5">
                  {row.archivedAt}
                </p>
                <p className="text-theme-xs text-gray-400 dark:text-gray-500 mt-0.5">
                  {row.archivedByName}
                </p>
              </div>
              <div>
                <p className="text-theme-xs text-gray-400 dark:text-gray-500 font-medium uppercase tracking-wide">
                  Date Received
                </p>
                <p className="text-theme-xs text-gray-700 dark:text-gray-300 mt-0.5">
                  {row.dateReceived}
                </p>
              </div>
            </div>
          </div>
        )}
      />

      {viewTarget && (
        <ArchivedIncomingDocumentDetailsModal
          document={viewTarget.raw}
          onClose={() => setViewTarget(null)}
        />
      )}

      {restoreTarget && (
        <RestoreArchivedIncomingDocumentModal
          document={restoreTarget}
          onClose={() => setRestoreTarget(null)}
        />
      )}

      {deleteTarget && (
        <DeleteArchivedIncomingDocumentModal
          document={deleteTarget}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </>
  );
}
