import { Eye, RotateCcw, Trash2 } from "lucide-react";
import TableShell, {
  type TableShellColumn,
} from "../../../../../components/tables/TableShell";
import KebabMenu from "../../../../../components/ui/kebab-menu/KebabMenu";
import type { TableShellProp } from "../../../../../type/table-shell-prop";
import { useArchivedOutgoingDocumentsTable } from "../hooks/use-archived-outgoing-document-table";
import type { ArchivedOutgoingDocumentRow } from "../types/archived-outgoing-document-row.type";
import ArchivedOutgoingDocumentFilters from "./ArchivedOutgoingDocumentFilters";
import ArchivedOutgoingDocumentDetailsModal from "./modal/ArchivedOutgoingDocumentDetailsModal";
import DeleteArchivedOutgoingDocumentModal from "./modal/DeleteArchivedOutgoingDocumentModal";
import RestoreArchivedOutgoingDocumentModal from "./modal/RestoreArchivedOutgoingDocumentModal";

export default function ArchivedOutgoingDocumentTable({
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
  } = useArchivedOutgoingDocumentsTable();

  const rowActions = (row: ArchivedOutgoingDocumentRow) => [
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

  const columns: TableShellColumn<ArchivedOutgoingDocumentRow>[] = [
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
            title={row.to}
          >
            To: {row.to}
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
      label: "Date Prepared",
      width: "w-24",
      render: (row) => (
        <span className="text-gray-500 text-theme-sm dark:text-gray-400 whitespace-nowrap">
          {row.datePrepared}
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
      <TableShell<ArchivedOutgoingDocumentRow>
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
          <ArchivedOutgoingDocumentFilters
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
                  To: {row.to}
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
                  {row.archivedByPosition ? ` · ${row.archivedByPosition}` : ""}
                </p>
              </div>
              <div>
                <p className="text-theme-xs text-gray-400 dark:text-gray-500 font-medium uppercase tracking-wide">
                  Date Prepared
                </p>
                <p className="text-theme-xs text-gray-700 dark:text-gray-300 mt-0.5">
                  {row.datePrepared}
                </p>
              </div>
            </div>
          </div>
        )}
      />

      {viewTarget && (
        <ArchivedOutgoingDocumentDetailsModal
          document={viewTarget.raw}
          onClose={() => setViewTarget(null)}
        />
      )}

      {restoreTarget && (
        <RestoreArchivedOutgoingDocumentModal
          document={restoreTarget}
          onClose={() => setRestoreTarget(null)}
        />
      )}

      {deleteTarget && (
        <DeleteArchivedOutgoingDocumentModal
          document={deleteTarget}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </>
  );
}
