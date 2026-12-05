import { useState } from "react";
import Pagination from "../../../../components/common/Pagination";
import DashboardTabs, { type TabItem } from "./DivisionTabs";

type DocStatus = "pending" | "ongoing" | "completed";
type DocType = "Incoming" | "Outgoing";
type DocFilter = DocStatus | "overdue" | "all";

interface DivisionDocument {
  id: number;
  code: string;
  title: string;
  type: DocType;
  from: string;
  status: DocStatus;
  receivedAt: string;
  /** Past due date and not completed — compute this on the backend */
  overdue?: boolean;
}

// Replace with real data from your API
const documents: DivisionDocument[] = [
  {
    id: 1,
    code: "INC-2024-061",
    title: "Request for Road Survey Report",
    type: "Incoming",
    from: "Records Section",
    status: "pending",
    receivedAt: "2024-06-20 14:10",
  },
  {
    id: 2,
    code: "INC-2024-060",
    title: "Bridge Inspection Findings",
    type: "Incoming",
    from: "Planning Division",
    status: "ongoing",
    receivedAt: "2024-06-20 11:42",
  },
  {
    id: 3,
    code: "OUT-2024-033",
    title: "Equipment Procurement Memo",
    type: "Outgoing",
    from: "Admin Division",
    status: "completed",
    receivedAt: "2024-06-20 09:15",
  },
  {
    id: 4,
    code: "INC-2024-058",
    title: "Drainage Project Endorsement",
    type: "Incoming",
    from: "Records Section",
    status: "pending",
    receivedAt: "2024-06-19 16:30",
    overdue: true,
  },
  {
    id: 5,
    code: "INC-2024-056",
    title: "Budget Realignment Request",
    type: "Incoming",
    from: "Finance Division",
    status: "ongoing",
    receivedAt: "2024-06-19 13:05",
    overdue: true,
  },
  {
    id: 6,
    code: "INC-2024-052",
    title: "Site Inspection Schedule",
    type: "Incoming",
    from: "Records Section",
    status: "completed",
    receivedAt: "2024-06-18 10:20",
  },
  {
    id: 7,
    code: "OUT-2024-030",
    title: "Certificate of Completion",
    type: "Outgoing",
    from: "Admin Division",
    status: "completed",
    receivedAt: "2024-06-18 08:45",
  },
];

const statusConfig: Record<DocStatus, { label: string; dot: string; badge: string }> = {
  pending: { label: "Pending", dot: "bg-warning", badge: "text-warning" },
  ongoing: {
    label: "On-going",
    dot: "bg-blue-400",
    badge: "text-blue-500 dark:text-blue-400",
  },
  completed: { label: "Completed", dot: "bg-success", badge: "text-success" },
};

function matches(d: DivisionDocument, f: DocFilter) {
  if (f === "all") return true;
  if (f === "overdue") return !!d.overdue;
  return d.status === f;
}

const ITEMS_PER_PAGE = 5;

export default function DivisionRecentDocuments() {
  const [filter, setFilter] = useState<DocFilter>("all");
  const [currentPage, setCurrentPage] = useState(1);

  const tabs: TabItem<DocFilter>[] = (
    [
      { id: "all", label: "All" },
      { id: "pending", label: "Pending" },
      { id: "ongoing", label: "On-going" },
      { id: "completed", label: "Completed" },
      { id: "overdue", label: "Overdue" },
    ] as { id: DocFilter; label: string }[]
  ).map((t) => ({ ...t, count: documents.filter((d) => matches(d, t.id)).length }));

  const filtered = documents.filter((d) => matches(d, filter));
  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const pageStart = (currentPage - 1) * ITEMS_PER_PAGE;
  const paged = filtered.slice(pageStart, pageStart + ITEMS_PER_PAGE);

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] sm:p-6">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
          Assigned Documents
        </h3>
        <p className="mt-1 text-gray-500 text-theme-sm dark:text-gray-400">
          Everything routed to your division, newest first
        </p>
      </div>

      <DashboardTabs
        idPrefix="docs-status"
        tabs={tabs}
        active={filter}
        onChange={(id) => {
          setCurrentPage(1);
          setFilter(id);
        }}
        className="mb-4"
      />

      {paged.length === 0 ? (
        <p className="text-center text-theme-sm text-gray-400 dark:text-gray-500 py-10">
          No documents match this filter.
        </p>
      ) : (
        <>
          <div className="rounded-xl border border-gray-100 dark:border-white/[0.06] overflow-x-auto custom-scrollbar">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-[#f1f5f9] dark:border-white/[0.06] bg-[#f1f5f9] dark:bg-white/[0.02]">
                  {["Code", "Title", "Type", "From", "Status", "Received"].map((h) => (
                    <th
                      key={h}
                      className="px-3 py-2.5 text-theme-xs font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] dark:divide-white/[0.05]">
                {paged.map((d) => {
                  const sc = statusConfig[d.status];
                  return (
                    <tr
                      key={d.id}
                      className="hover:bg-gray-50/60 dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="px-3 py-2.5 text-theme-xs font-mono text-gray-700 dark:text-gray-300 whitespace-nowrap">
                        {d.code}
                      </td>
                      <td
                        className="px-3 py-2.5 text-theme-sm text-gray-700 dark:text-gray-300 max-w-[240px] truncate"
                        title={d.title}
                      >
                        {d.title}
                      </td>
                      <td className="px-3 py-2.5 text-theme-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                        {d.type}
                      </td>
                      <td className="px-3 py-2.5 text-theme-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                        {d.from}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-theme-xs font-medium ${sc.badge}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
                          {sc.label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-theme-xs font-mono text-gray-400 dark:text-gray-500 whitespace-nowrap">
                        {d.receivedAt}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </>
      )}

      <button className="mt-4 w-full py-2 text-theme-sm font-medium text-primary dark:text-secondary hover:underline text-center transition-colors">
        View all assigned documents →
      </button>
    </div>
  );
}
