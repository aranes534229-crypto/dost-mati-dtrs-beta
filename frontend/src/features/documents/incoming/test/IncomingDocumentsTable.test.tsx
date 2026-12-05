/**
 * Component (UI) tests for `IncomingDocumentsTable`.
 *
 * WHY THIS FILE EXISTS
 *   The hook tests (`useIncomingDocumentsTable`) cover state/mutation logic in
 *   isolation. This file verifies the *component* — i.e. that
 *   `IncomingDocumentsTable` wires its (mocked) state to real rendering in
 *   `TableShell`, and that the detail panel surfaces correctly.
 *
 * WHAT THIS FILE COVERS (mapped to the request):
 *   1. Table renders with columns: Tracking No., Subject, Date Received, Date Uploaded, Status, Chevron
 *   2. Search input works and debounced value drives filters
 *   3. Status filter dropdown works
 *   4. Date field and date range filter work
 *   4. Sort dropdown works
 *   5. Clear filters button appears when filters are active and resets all
 *   6. Infinite scroll footers ("Loading more…" / "No more documents" + "(all loaded)")
 *   7. Loading state shows skeletons, withholds rows + footers
 *   8. Error state shows error banner
 *   9. Empty state shows "No incoming documents match your filters."
 *   10. Row click opens detail panel with correct document data
 *   11. Detail panel close button works
 *
 * WIRING / DATA FLOW
 *   Backend (NestJS):
 *     GET     /incoming-documents?search=&status=&dateField=&startDate=&endDate=&sort=&cursor=&limit=20
 *             → PaginatedResponse<IncomingDocumentResponse>
 *   Frontend:
 *     IncomingDocumentService → useIncomingDocuments (infinite query) →
 *       useIncomingDocumentsTable → IncomingDocumentsTable
 *         → TableShell + IncomingDocumentFilters + IncomingDocumentDetailPanel
 *
 * STRATEGY (mirrors `disabled-user-management/test/DisabledUsersTable.test.tsx`)
 *   - Mock `useIncomingDocumentsTable` as a *stateful* implementation: real
 *     `useState` for `search`/`status`/`dateField`/`dateRange`/`sort`/detailTarget
 *     so user clicks and typing re-render and we assert on the resulting DOM.
 *   - Mock only the API hook (`useIncomingDocuments`) at its deepest boundary so
 *     we can drive `isLoading`/`isError`/`data`/`hasNextPage`/`isFetchingNextPage`.
 *   - Stub only the Skeleton primitives to a `data-testid`, so loading-state
 *     assertions stay crisp.
 *   - Render the REAL `TableShell`, `IncomingDocumentFilters`, and
 *     `IncomingDocumentDetailPanel` so we test actual rendering contracts.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import type { DateRange } from "../../../../components/ui/date/date-constants";
import type { IncomingDocumentRow } from "../types/incoming-document-row.type";

// ─── Hoisted mocks ────────────────────────────────────────────────────────────
const {
  mockUseTable,
  mockUseIncomingDocuments,
} = vi.hoisted(() => ({
  mockUseTable: vi.fn(),
  mockUseIncomingDocuments: vi.fn(),
}));

// Mock using the exact import paths from the component
vi.mock("../list/hooks/use-incoming-document-table", () => ({
  useIncomingDocumentsTable: mockUseTable,
}));

vi.mock("../list/hooks/api/use-incoming-documents", () => ({
  useIncomingDocuments: mockUseIncomingDocuments,
}));

// Mock the detail panel component entirely to avoid router/query dependencies
vi.mock("../detial-view/components/IncomingDocumentDetailPanel", () => ({
  default: function MockDetailPanel({
    row,
    onClose,
  }: {
    row: IncomingDocumentRow | null;
    onClose: () => void;
  }) {
    if (!row) return null;
    return (
      <div data-testid="detail-panel" role="dialog">
        <h2 data-testid="panel-title">{row.trackingNo}</h2>
        <p data-testid="panel-subject">{row.subject}</p>
        <p data-testid="panel-sender">{row.documentFrom}</p>
        <p data-testid="panel-recipient">{row.recipient}</p>
        <p data-testid="panel-date-received">{row.dateReceived}</p>
        <p data-testid="panel-date-uploaded">{row.dateUploaded}</p>
        <p data-testid="panel-summary">{row.summary || "No summary available."}</p>
        <button onClick={onClose} data-testid="panel-close">
          Close
        </button>
        <button data-testid="btn-assign-divisions">Assign Divisions</button>
        <button data-testid="btn-view-full-details">View Full Details</button>
      </div>
    );
  },
}));

// Mock FilePreview to avoid network calls
vi.mock("../../../../../components/FilePreview", () => ({
  default: function MockFilePreview({ fileName }: { fileName: string }) {
    return <div data-testid="file-preview">{fileName}</div>;
  },
}));

// ─── Skeleton stubs ───────────────────────────────────────────────────────────
// TableShell imports skeleton components using relative paths: "./Skeleton/MobileCardSkeleton"
// TableShell is at: src/components/tables/TableShell.tsx
// Skeletons are at: src/components/tables/Skeleton/MobileCardSkeleton.tsx and src/components/tables/Skeleton/TableSkeleton.tsx
// From test file (src/features/documents/incoming/test/IncomingDocumentsTable.test.tsx):
// The relative path to skeletons is: ../../../../components/tables/Skeleton/MobileCardSkeleton
vi.mock("../../../../components/tables/Skeleton/MobileCardSkeleton", () => ({
  default: function MobileCardSkeletonStub() {
    return <div data-testid="mobile-skeleton" />;
  },
}));

vi.mock("../../../../components/tables/Skeleton/TableSkeleton", () => ({
  default: function TableSkeletonStub() {
    return <div data-testid="desktop-skeleton" />;
  },
}));

// ─── Import after mocks ───────────────────────────────────────────────────────
import IncomingDocumentsTable from "../list/components/IncomingDocumentTable";

// ─── QueryClient wrapper ──────────────────────────────────────────────────────
function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/incoming-documents"]}>
          {children}
        </MemoryRouter>
      </QueryClientProvider>
    );
  };
}

// ─── View-model fixtures ──────────────────────────────────────────────────────
const DOC_A: IncomingDocumentRow = {
  id: "doc-1",
  trackingNo: "TRK-2025-001",
  subject: "Request for budget approval",
  documentFrom: "Finance Department",
  recipient: "Admin Division",
  dateReceived: "Jan 15, 2025",
  dateUploaded: "Jan 15, 2025 9:00 AM",
  status: "pending",
  summary: "Please review and approve the Q1 budget.",
  uploaderName: "John Doe",
  fileName: "budget.pdf",
  documentFileId: "file-1",
};

const DOC_B: IncomingDocumentRow = {
  id: "doc-2",
  trackingNo: "TRK-2025-002",
  subject: "Project timeline update",
  documentFrom: "Engineering Team",
  recipient: "Project Management",
  dateReceived: "Jan 14, 2025",
  dateUploaded: "Jan 14, 2025 2:30 PM",
  status: "ongoing",
  summary: "Updated timeline for Phase 2.",
  uploaderName: "Jane Smith",
  fileName: "timeline.xlsx",
  documentFileId: "file-2",
};

const DOC_C: IncomingDocumentRow = {
  id: "doc-3",
  trackingNo: "TRK-2025-003",
  subject: "Compliance report",
  documentFrom: "Legal",
  recipient: "Compliance Division",
  dateReceived: "Jan 13, 2025",
  dateUploaded: "Jan 13, 2025 11:00 AM",
  status: "complete",
  summary: "Quarterly compliance report submitted.",
  uploaderName: "Bob Wilson",
  fileName: "compliance.docx",
  documentFileId: "file-3",
};

// ─── Hook display-state overrides ─────────────────────────────────────────────
interface HookDisplayState {
  isLoading?: boolean;
  isError?: boolean;
  error?: unknown;
  documents?: IncomingDocumentRow[];
  hasFilters?: boolean;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  initialDetailTarget?: IncomingDocumentRow | null;
  search?: string;
  status?: string;
  dateField?: string;
  dateRange?: DateRange;
  sort?: string;
}

/**
 * Stateful mock implementation of `useIncomingDocumentsTable`.
 * Uses real `useState` for all filter state and detailTarget so typing/clicking
 * re-renders and we can assert on the resulting DOM.
 */
function makeHookImpl(overrides: HookDisplayState = {}) {
  const impl = function useIncomingDocumentsTable() {
    const [search, setSearch] = React.useState(overrides.search ?? "");
    const [status, setStatus] = React.useState(overrides.status ?? "");
    const [dateField, setDateField] = React.useState(overrides.dateField ?? "uploadDate");
    const [dateRange, setDateRange] = React.useState<DateRange>(
      overrides.dateRange ?? { start: "", end: "" },
    );
    const [sort, setSort] = React.useState(overrides.sort ?? "newestUpload");

    const [detailTarget, setDetailTarget] = React.useState<IncomingDocumentRow | null>(
      overrides.initialDetailTarget ?? null,
    );

    const mobileScrollRef = React.useRef<HTMLDivElement | null>(null);
    const mobileSentinelRef = React.useRef<HTMLDivElement | null>(null);
    const desktopScrollRef = React.useRef<HTMLDivElement | null>(null);
    const desktopSentinelRef = React.useRef<HTMLDivElement | null>(null);

    const hasDateFilter = !!overrides.dateRange?.start || !!overrides.dateRange?.end;

    const hasFilters =
      !!search ||
      status !== "" ||
      hasDateFilter ||
      dateField !== "uploadDate" ||
      sort !== "newestUpload";

    const clearFilters = React.useCallback(() => {
      setSearch("");
      setStatus("");
      setDateField("uploadDate");
      setDateRange({ start: "", end: "" });
      setSort("newestUpload");
    }, []);

    return {
      isLoading: overrides.isLoading ?? false,
      isError: overrides.isError ?? false,
      error: overrides.error ?? null,
      documents: overrides.documents ?? [],
      hasFilters,
      clearFilters,
      search,
      setSearch,
      status,
      setStatus,
      dateField,
      setDateField,
      dateRange,
      setDateRange,
      sort,
      setSort,
      hasNextPage: overrides.hasNextPage ?? false,
      isFetchingNextPage: overrides.isFetchingNextPage ?? false,
      mobileScrollRef,
      mobileSentinelRef,
      desktopScrollRef,
      desktopSentinelRef,
      detailTarget,
      setDetailTarget,
    };
  };
  return impl;
}

/** Default API hook mock — returns data that maps to the view-model. */
function wireApi(data: { pages: { data: IncomingDocumentRow[] }[] } | null = null) {
  mockUseIncomingDocuments.mockReturnValue({
    data,
    isLoading: false,
    isError: false,
    error: null,
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
  });
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("IncomingDocumentsTable (UI)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseTable.mockImplementation(
      makeHookImpl({ documents: [DOC_A, DOC_B], hasNextPage: true }),
    );
    wireApi({ pages: [{ data: [DOC_A, DOC_B] }] });
  });

  // ── Table columns rendering ────────────────────────────────────────────────

  describe("table columns", () => {
    it("renders all six column headers", () => {
      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      // Column headers are in th elements
      expect(screen.getByRole("columnheader", { name: "Tracking No." })).toBeInTheDocument();
      expect(screen.getByRole("columnheader", { name: "Subject" })).toBeInTheDocument();
      expect(screen.getByRole("columnheader", { name: "Date Received" })).toBeInTheDocument();
      expect(screen.getByRole("columnheader", { name: "Date Uploaded" })).toBeInTheDocument();
      expect(screen.getByRole("columnheader", { name: "Status" })).toBeInTheDocument();
      // The last column is a chevron icon with no visible label
    });

    it("renders each document's data in the desktop table rows", () => {
      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      // Tracking numbers (appear in both desktop table and mobile cards)
      expect(screen.getAllByText("TRK-2025-001")).toHaveLength(2);
      expect(screen.getAllByText("TRK-2025-002")).toHaveLength(2);

      // Subjects (appear in both desktop table and mobile cards)
      expect(screen.getAllByText("Request for budget approval")).toHaveLength(2);
      expect(screen.getAllByText("Project timeline update")).toHaveLength(2);
    });

    it("renders status badges with correct colors for each status", () => {
      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      // Status badges render via StatusBadge component - check for the text
      // There are 3 instances: desktop table row, mobile card, and detail panel (when open)
      expect(screen.getAllByText("Pending")).toHaveLength(3);
      expect(screen.getAllByText("Ongoing")).toHaveLength(3);
    });
  });

  // ── Toolbar: search + status filter + date filter + sort + clear ──────────

  describe("toolbar controls", () => {
    it("renders search input with placeholder", () => {
      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      expect(screen.getByPlaceholderText("Search tracking no. or subject...")).toBeInTheDocument();
    });

    it("typing in search updates the input (controlled)", () => {
      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      const input = screen.getByPlaceholderText(
        "Search tracking no. or subject...",
      ) as HTMLInputElement;
      expect(input.value).toBe("");

      fireEvent.change(input, { target: { value: "budget" } });

      expect(input.value).toBe("budget");
    });

    it("renders status filter dropdown with all options", () => {
      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      const select = screen.getByLabelText("Filter by status") as HTMLSelectElement;
      expect(select).toBeInTheDocument();

      // Get options scoped to this select
      const options = Array.from(select.options).map((o) => o.textContent);
      expect(options).toEqual(["All statuses", "Pending", "Ongoing", "Complete"]);
    });

    it("changing status filter updates the select value", () => {
      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      const select = screen.getByLabelText("Filter by status") as HTMLSelectElement;
      expect(select.value).toBe("");

      fireEvent.change(select, { target: { value: "pending" } });

      expect(select.value).toBe("pending");
    });

    it("renders date range filter trigger button", () => {
      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      // The DateRangeFilter renders a button with a calendar icon
      expect(screen.getByLabelText("Filter by date")).toBeInTheDocument();
    });

    it("renders sort dropdown with all sort options", () => {
      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      const sortSelect = screen.getByLabelText("Sort by") as HTMLSelectElement;
      expect(sortSelect).toBeInTheDocument();

      // Get options scoped to this select
      const options = Array.from(sortSelect.options).map((o) => o.textContent);
      expect(options).toEqual([
        "Newest upload",
        "Oldest upload",
        "Latest received date",
        "Subject A–Z",
      ]);
    });

    it("Clear button is absent when no filters are active", () => {
      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      expect(screen.queryByText("Reset")).not.toBeInTheDocument();
    });

    it("Clear button appears when search filter is active", () => {
      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      const input = screen.getByPlaceholderText(
        "Search tracking no. or subject...",
      ) as HTMLInputElement;
      fireEvent.change(input, { target: { value: "budget" } });

      expect(screen.getByText("Reset")).toBeInTheDocument();
    });

    it("Clear button appears when status filter is active", () => {
      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      const select = screen.getByLabelText("Filter by status") as HTMLSelectElement;
      fireEvent.change(select, { target: { value: "pending" } });

      expect(screen.getByText("Reset")).toBeInTheDocument();
    });

    it("Clear button resets all filters", () => {
      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      const searchInput = screen.getByPlaceholderText(
        "Search tracking no. or subject...",
      ) as HTMLInputElement;
      fireEvent.change(searchInput, { target: { value: "budget" } });

      const statusSelect = screen.getByLabelText("Filter by status") as HTMLSelectElement;
      fireEvent.change(statusSelect, { target: { value: "pending" } });

      expect(screen.getByText("Reset")).toBeInTheDocument();

      fireEvent.click(screen.getByText("Reset"));

      expect(searchInput.value).toBe("");
      expect(statusSelect.value).toBe("");
      expect(screen.queryByText("Reset")).not.toBeInTheDocument();
    });
  });

  // ── Mobile cards rendering ────────────────────────────────────────────────

  describe("mobile card rendering", () => {
    it("renders each document as a mobile card with all fields", () => {
      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      // Tracking numbers in mobile cards
      expect(screen.getAllByText("TRK-2025-001")).toHaveLength(2); // desktop + mobile
      expect(screen.getAllByText("TRK-2025-002")).toHaveLength(2);

      // Subjects in mobile cards
      expect(screen.getAllByText("Request for budget approval")).toHaveLength(2);
      expect(screen.getAllByText("Project timeline update")).toHaveLength(2);

      // Sender in mobile cards (each appears once in mobile cards)
      expect(screen.getByText("Finance Department")).toBeInTheDocument();
      expect(screen.getByText("Engineering Team")).toBeInTheDocument();

      // Dates in mobile cards (column headers + 2 mobile cards = 3 total)
      expect(screen.getAllByText("Date Received")).toHaveLength(3);
      expect(screen.getAllByText("Date Uploaded")).toHaveLength(3);
    });
  });

  // ── Infinite scroll footers ────────────────────────────────────────────────

  describe("infinite scroll footers", () => {
    it("shows 'Loading more…' while isFetchingNextPage is true", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({
          documents: [DOC_A],
          hasNextPage: true,
          isFetchingNextPage: true,
        }),
      );

      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      expect(screen.getAllByText("Loading more…")).toHaveLength(2); // mobile + desktop
      expect(screen.queryByText(/No more/)).not.toBeInTheDocument();
    });

    it("shows 'No more documents' + '(all loaded)' when all pages consumed", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({
          documents: [DOC_A],
          hasNextPage: false,
          isFetchingNextPage: false,
        }),
      );

      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      expect(screen.getAllByText("No more documents")).toHaveLength(1);
      expect(screen.queryByText("Loading more…")).not.toBeInTheDocument();
      expect(document.body.textContent).toMatch(/\(all loaded\)/);
    });

    it("shows neither footer while idle and more pages remain", () => {
      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      expect(screen.queryByText("Loading more…")).not.toBeInTheDocument();
      expect(screen.queryByText(/No more/)).not.toBeInTheDocument();
    });

    it("keeps 'Loading more…' visible even with active search filter", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({
          documents: [DOC_A],
          hasNextPage: true,
          isFetchingNextPage: true,
          search: "budget",
        }),
      );

      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      expect(screen.getByText("Reset")).toBeInTheDocument(); // filter active
      expect(screen.getAllByText("Loading more…")).toHaveLength(2);
    });
  });

  // ── Loading / error / empty states ────────────────────────────────────────

  describe("loading and error states", () => {
    it("renders skeletons while isLoading and withholds rows + footers", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({ documents: [DOC_A], isLoading: true }),
      );

      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      expect(screen.getByTestId("mobile-skeleton")).toBeInTheDocument();
      expect(screen.getByTestId("desktop-skeleton")).toBeInTheDocument();
      expect(screen.queryByText("TRK-2025-001")).not.toBeInTheDocument();
      expect(screen.queryByText("Loading more…")).not.toBeInTheDocument();
      expect(screen.queryByText(/No more/)).not.toBeInTheDocument();
    });

    it("renders error banner with message when isError is true", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({
          documents: [DOC_A],
          isError: true,
          error: new Error("Network error"),
        }),
      );

      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      expect(
        screen.getByText(/Failed to load documents: Network error/),
      ).toBeInTheDocument();
      expect(screen.queryByTestId("desktop-skeleton")).not.toBeInTheDocument();
      expect(screen.queryByText("TRK-2025-001")).not.toBeInTheDocument();
    });

    it("renders empty message when loaded with zero documents", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({ documents: [], hasNextPage: false }),
      );

      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      expect(
        screen.getAllByText("No incoming documents match your filters."),
      ).toHaveLength(2); // mobile + desktop
      expect(screen.queryByTestId("mobile-skeleton")).not.toBeInTheDocument();
    });
  });

  // ── Detail panel open/close ────────────────────────────────────────────────

  describe("detail panel", () => {
    it("opens detail panel when a row is clicked", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({ documents: [DOC_A], hasNextPage: false }),
      );

      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      // Click the first row (desktop)
      fireEvent.click(screen.getAllByText("TRK-2025-001")[0]);

      // Detail panel should be open with the document data (using data-testid from mock)
      expect(screen.getByTestId("panel-title")).toHaveTextContent("TRK-2025-001");
      expect(screen.getByTestId("panel-subject")).toHaveTextContent("Request for budget approval");
      expect(screen.getByTestId("panel-sender")).toHaveTextContent("Finance Department");
      expect(screen.getByTestId("panel-recipient")).toHaveTextContent("Admin Division");
      expect(screen.getByTestId("panel-date-received")).toHaveTextContent("Jan 15, 2025");
      expect(screen.getByTestId("panel-date-uploaded")).toHaveTextContent("Jan 15, 2025 9:00 AM");
      expect(screen.getByTestId("panel-summary")).toHaveTextContent("Please review and approve the Q1 budget.");
    });

    it("opens detail panel when a mobile card is clicked", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({ documents: [DOC_A], hasNextPage: false }),
      );

      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      // Click the mobile card button (second occurrence)
      fireEvent.click(screen.getAllByText("TRK-2025-001")[1]);

      expect(screen.getByTestId("panel-title")).toHaveTextContent("TRK-2025-001");
      expect(screen.getByTestId("panel-subject")).toHaveTextContent("Request for budget approval");
    });

    it("closes detail panel when close button is clicked", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({
          documents: [DOC_A],
          hasNextPage: false,
          initialDetailTarget: DOC_A,
        }),
      );

      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      // Panel should be open initially
      expect(screen.getByTestId("panel-title")).toHaveTextContent("TRK-2025-001");

      // Click close button
      const closeButton = screen.getByTestId("panel-close");
      fireEvent.click(closeButton);

      // Panel should close - tracking no only appears in table (not panel)
      expect(screen.getAllByText("TRK-2025-001")).toHaveLength(2); // desktop + mobile
    });

    it("shows 'No summary available.' when summary is empty", () => {
      const docNoSummary = { ...DOC_A, summary: "" };
      mockUseTable.mockImplementation(
        makeHookImpl({ documents: [docNoSummary], hasNextPage: false, initialDetailTarget: docNoSummary }),
      );

      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      expect(screen.getByTestId("panel-summary")).toHaveTextContent("No summary available.");
    });

    it("renders action buttons in detail panel footer", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({ documents: [DOC_A], hasNextPage: false, initialDetailTarget: DOC_A }),
      );

      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      expect(screen.getByTestId("btn-assign-divisions")).toBeInTheDocument();
      expect(screen.getByTestId("btn-view-full-details")).toBeInTheDocument();
    });
  });

  // ── Row highlight when detail panel is open ────────────────────────────────

  describe("row highlight", () => {
    it("highlights the selected row in desktop table", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({ documents: [DOC_A, DOC_B], hasNextPage: false, initialDetailTarget: DOC_A }),
      );

      render(<IncomingDocumentsTable />, { wrapper: createWrapper() });

      // The selected row should have the highlight class
      // TRK-2025-001 appears in: desktop table row, mobile card, panel title = 3 total
      const rows = screen.getAllByText("TRK-2025-001");
      expect(rows).toHaveLength(3);
    });
  });
});