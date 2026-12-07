/**
 * Component (UI) tests for `ArchivedIncomingDocumentTable`.
 *
 * WHAT THIS FILE COVERS:
 *   1. Table renders with proper columns and data
 *   2. Row actions (View Details, Restore, Delete) open correct modals
 *   3. Search, sort, and filter controls work
 *   4. Infinite scroll footers render correctly
 * 5. Loading and error states
 *   6. Empty state
 */

import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ArchivedIncomingDocumentRow } from "../types/archived-incoming-document-row.type";
import type { ArchivedIncomingDocumentSortOrder } from "../types/archived-incoming-document.types";
import { DEFAULT_ARCHIVED_SORT } from "../../constants";

// ─── Hoisted mocks ───────────────────────────────────────────────────────
const {
  mockUseTable,
  mockUseDetailsModal,
  mockUseRestoreModal,
  mockUseDeleteModal,
} = vi.hoisted(() => ({
  mockUseTable: vi.fn(),
  mockUseDetailsModal: vi.fn(),
  mockUseRestoreModal: vi.fn(),
  mockUseDeleteModal: vi.fn(),
}));

vi.mock("../../hooks/use-archived-incoming-document-table", () => ({
  useArchivedIncomingDocumentsTable: mockUseTable,
}));

vi.mock("../../hooks/use-archived-incoming-document-details.modal", () => ({
  useArchivedIncomingDocumentDetailsModal: mockUseDetailsModal,
}));

vi.mock("../../hooks/use-restore-archived-incoming-document-modal", () => ({
  useRestoreArchivedIncomingDocumentModal: mockUseRestoreModal,
}));

vi.mock("../../hooks/use-delete-archived-incoming-document-modal", () => ({
  useDeleteArchivedIncomingDocumentModal: mockUseDeleteModal,
}));

// ─── Skeleton stubs ──────────────────────────────────────────────────────
vi.mock("../../../../../components/tables/Skeleton/MobileCardSkeleton", () => ({
  default: function MobileCardSkeletonStub() {
    return <div data-testid="mobile-skeleton" />;
  },
}));

vi.mock("../../../../../components/tables/Skeleton/TableSkeleton", () => ({
  default: function TableSkeletonStub() {
    return <div data-testid="desktop-skeleton" />;
  },
}));

import ArchivedIncomingDocumentTable from "../ArchivedIncomingDocumentTable";

// ─── View-model fixtures ─────────────────────────────────────────────────
const DOC_A: ArchivedIncomingDocumentRow = {
  id: "doc-1",
  trackingNo: "INC-2024-0001",
  subject: "Test Subject A",
  documentFrom: "Sender A",
  archivedAt: "Jan 15, 2024, 10:00 AM",
  archivedByName: "John Doe",
  archivedByPosition: "Admin",
  dateReceived: "2024-01-10",
  raw: {
    id: "doc-1",
    trackingNo: "INC-2024-0001",
    subject: "Test Subject A",
    document_from: "Sender A",
    archived_at: "2024-01-15T10:00:00Z",
    archived_by_name: "John Doe",
    archived_by_position: "Admin",
    date_received: "2024-01-10",
  },
};

const DOC_B: ArchivedIncomingDocumentRow = {
  id: "doc-2",
  trackingNo: "INC-2024-0002",
  subject: "Test Subject B",
  documentFrom: "Sender B",
  archivedAt: "Jan 14, 2024, 02:30 PM",
  archivedByName: "Jane Smith",
  archivedByPosition: "Receiver",
  dateReceived: "2024-01-09",
  raw: {
    id: "doc-2",
    trackingNo: "INC-2024-0002",
    subject: "Test Subject B",
    document_from: "Sender B",
    archived_at: "2024-01-14T14:30:00Z",
    archived_by_name: "Jane Smith",
    archived_by_position: "Receiver",
    date_received: "2024-01-09",
  },
};

interface HookDisplayState {
  isLoading?: boolean;
  isError?: boolean;
  error?: unknown;
  documents?: ArchivedIncomingDocumentRow[];
  hasFilters?: boolean;
  search?: string;
  sort?: ArchivedIncomingDocumentSortOrder;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  viewTarget?: ArchivedIncomingDocumentRow | null;
  restoreTarget?: ArchivedIncomingDocumentRow | null;
  deleteTarget?: ArchivedIncomingDocumentRow | null;
}

function makeHookImpl(overrides: HookDisplayState = {}) {
  const impl = function useArchivedIncomingDocumentsTable() {
    const [search, setSearch] = React.useState(overrides.search ?? "");
    const [sort, setSort] = React.useState<ArchivedIncomingDocumentSortOrder>(
      overrides.sort ?? DEFAULT_ARCHIVED_SORT,
    );

    const [viewTarget, setViewTarget] = React.useState<ArchivedIncomingDocumentRow | null>(
      overrides.viewTarget ?? null,
    );
    const [restoreTarget, setRestoreTarget] = React.useState<ArchivedIncomingDocumentRow | null>(
      overrides.restoreTarget ?? null,
    );
    const [deleteTarget, setDeleteTarget] = React.useState<ArchivedIncomingDocumentRow | null>(
      overrides.deleteTarget ?? null,
    );

    const mobileScrollRef = React.useRef<HTMLDivElement | null>(null);
    const mobileSentinelRef = React.useRef<HTMLDivElement | null>(null);
    const desktopScrollRef = React.useRef<HTMLDivElement | null>(null);
    const desktopSentinelRef = React.useRef<HTMLDivElement | null>(null);

    const hasFilters = overrides.hasFilters ?? (!!search || sort !== DEFAULT_ARCHIVED_SORT);

    const clearFilters = React.useCallback(() => {
      setSearch("");
      setSort(DEFAULT_ARCHIVED_SORT);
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
      sort,
      setSort,
      hasNextPage: overrides.hasNextPage ?? false,
      isFetchingNextPage: overrides.isFetchingNextPage ?? false,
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
    };
  };
  return impl;
}

function wireModals() {
  mockUseDetailsModal.mockReturnValue({
    statusConfig: null,
    dateReceived: "Jan 10, 2024",
    createdAt: "Jan 15, 2024, 10:00 AM",
    updatedAt: "Jan 15, 2024, 10:00 AM",
    archivedAt: "Jan 15, 2024, 10:00 AM",
    uploader: null,
    archivedBy: null,
    copiedKey: null,
    copy: vi.fn(),
    EMPTY: "—",
  });

  mockUseRestoreModal.mockReturnValue({
    isRestoring: false,
    errorMessage: null,
    isStale: false,
    handleRestore: vi.fn(),
  });

  mockUseDeleteModal.mockReturnValue({
    isDeleting: false,
    confirmText: "",
    setConfirmText: vi.fn(),
    isConfirmed: false,
    handleDelete: vi.fn(),
  });
}

// ─── Tests ────────────────────────────────────────────────────────────────

describe("ArchivedIncomingDocumentTable (UI)", () => {
  beforeEach(() => {
    mockUseTable.mockImplementation(
      makeHookImpl({ documents: [DOC_A, DOC_B], hasNextPage: true }),
    );
    wireModals();
  });

  describe("rendering", () => {
    it("renders the table with column headers", () => {
      render(<ArchivedIncomingDocumentTable />);

      expect(screen.getByText("Tracking No.")).toBeInTheDocument();
      expect(screen.getByText("Subject")).toBeInTheDocument();
      expect(screen.getByText("Archived")).toBeInTheDocument();
      expect(screen.getByText("Date Received")).toBeInTheDocument();
      expect(screen.getByText("Action")).toBeInTheDocument();
    });

    it("renders each document row with tracking number", () => {
      render(<ArchivedIncomingDocumentTable />);

      expect(screen.getByText("INC-2024-0001")).toBeInTheDocument();
      expect(screen.getByText("INC-2024-0002")).toBeInTheDocument();
    });

    it("renders subject and document from in Subject column", () => {
      render(<ArchivedIncomingDocumentTable />);

      expect(screen.getByText("Test Subject A")).toBeInTheDocument();
      expect(screen.getByText("Sender A")).toBeInTheDocument();
      expect(screen.getByText("Test Subject B")).toBeInTheDocument();
      expect(screen.getByText("Sender B")).toBeInTheDocument();
    });

    it("renders archived date and archived by in Archived column", () => {
      render(<ArchivedIncomingDocumentTable />);

      expect(screen.getByText("Jan 15, 2024, 10:00 AM")).toBeInTheDocument();
      expect(screen.getByText("John Doe")).toBeInTheDocument();
      expect(screen.getByText("Admin")).toBeInTheDocument();
    });

    it("renders date received", () => {
      render(<ArchivedIncomingDocumentTable />);

      expect(screen.getByText("2024-01-10")).toBeInTheDocument();
      expect(screen.getByText("2024-01-09")).toBeInTheDocument();
    });

    it("renders kebab menu action button for each row", () => {
      render(<ArchivedIncomingDocumentTable />);

      const kebabButtons = screen.getAllByTitle("More actions");
      expect(kebabButtons).toHaveLength(2);
    });
  });

  describe("toolbar controls", () => {
    it("renders search input with placeholder", () => {
      render(<ArchivedIncomingDocumentTable />);

      expect(screen.getByPlaceholderText("Search...")).toBeInTheDocument();
    });

    it("typing in search updates input and shows Clear button", () => {
      render(<ArchivedIncomingDocumentTable />);

      const input = screen.getByPlaceholderText("Search...") as HTMLInputElement;
      fireEvent.change(input, { target: { value: "test" } });

      expect(input.value).toBe("test");
      expect(screen.getByText("Clear")).toBeInTheDocument();
    });

    it("Clear button resets search and sort", () => {
      render(<ArchivedIncomingDocumentTable />);

      const input = screen.getByPlaceholderText("Search...") as HTMLInputElement;
      fireEvent.change(input, { target: { value: "test" } });
      expect(screen.getByText("Clear")).toBeInTheDocument();

      fireEvent.click(screen.getByText("Clear"));

      expect(input.value).toBe("");
      expect(screen.queryByText("Clear")).not.toBeInTheDocument();
    });
  });

  describe("row actions", () => {
    it("opens View Details modal when clicking View Details in kebab", () => {
      render(<ArchivedIncomingDocumentTable />);

      fireEvent.click(screen.getAllByTitle("More actions")[0]);
      fireEvent.click(screen.getByRole("button", { name: "View Details" }));

      expect(screen.getByText("Archived Document Details")).toBeInTheDocument();
    });

    it("opens Restore modal when clicking Restore in kebab", () => {
      render(<ArchivedIncomingDocumentTable />);

      fireEvent.click(screen.getAllByTitle("More actions")[0]);
      fireEvent.click(screen.getByRole("button", { name: "Restore" }));

      expect(screen.getByText("Restore Document")).toBeInTheDocument();
    });

    it("opens Delete modal when clicking Delete in kebab", () => {
      render(<ArchivedIncomingDocumentTable />);

      fireEvent.click(screen.getAllByTitle("More actions")[0]);
      fireEvent.click(screen.getByRole("button", { name: "Delete" }));

      expect(screen.getByText("Delete Document")).toBeInTheDocument();
    });

    it("Delete action is marked as danger", () => {
      render(<ArchivedIncomingDocumentTable />);

      fireEvent.click(screen.getAllByTitle("More actions")[0]);
      const deleteBtn = screen.getByRole("button", { name: "Delete" });
      expect(deleteBtn).toHaveAttribute("data-danger", "true");
    });
  });

  describe("modals", () => {
    it("renders Details modal with document info when viewTarget is set", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({
          documents: [DOC_A],
          hasNextPage: false,
          viewTarget: DOC_A,
        }),
      );
      wireModals();

      render(<ArchivedIncomingDocumentTable />);

      expect(screen.getByText("Archived Document Details")).toBeInTheDocument();
      expect(screen.getByText("Test Subject A")).toBeInTheDocument();
    });

    it("renders Restore modal with document info when restoreTarget is set", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({
          documents: [DOC_A],
          hasNextPage: false,
          restoreTarget: DOC_A,
        }),
      );
      wireModals();

      render(<ArchivedIncomingDocumentTable />);

      expect(screen.getByText("Restore Document")).toBeInTheDocument();
      expect(screen.getByText("INC-2024-0001")).toBeInTheDocument();
      expect(screen.getByText("Test Subject A")).toBeInTheDocument();
    });

    it("renders Delete modal with document info when deleteTarget is set", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({
          documents: [DOC_A],
          hasNextPage: false,
          deleteTarget: DOC_A,
        }),
      );
      wireModals();

      render(<ArchivedIncomingDocumentTable />);

      expect(screen.getByText("Delete Document")).toBeInTheDocument();
      expect(screen.getByText("INC-2024-0001")).toBeInTheDocument();
      expect(screen.getByText("Test Subject A")).toBeInTheDocument();
    });

    it("closes Details modal when Cancel is clicked", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({
          documents: [DOC_A],
          hasNextPage: false,
          viewTarget: DOC_A,
        }),
      );
      wireModals();

      render(<ArchivedIncomingDocumentTable />);

      fireEvent.click(screen.getByRole("button", { name: "Close" }));
      expect(screen.queryByText("Archived Document Details")).not.toBeInTheDocument();
    });
  });

  describe("infinite scroll footers", () => {
    it("shows 'Loading more…' while fetching next page", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({
          documents: [DOC_A],
          hasNextPage: true,
          isFetchingNextPage: true,
        }),
      );
      wireModals();

      render(<ArchivedIncomingDocumentTable />);

      expect(screen.getAllByText("Loading more…")).toHaveLength(2);
    });

    it("shows 'No archived documents' when all pages consumed", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({
          documents: [DOC_A],
          hasNextPage: false,
          isFetchingNextPage: false,
        }),
      );
      wireModals();

      render(<ArchivedIncomingDocumentTable />);

      expect(screen.getByText("No archived documents match your filters.")).toBeInTheDocument();
    });
  });

  describe("loading and error states", () => {
    it("renders skeletons while loading", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({
          documents: [DOC_A],
          isLoading: true,
        }),
      );
      wireModals();

      render(<ArchivedIncomingDocumentTable />);

      expect(screen.getByTestId("mobile-skeleton")).toBeInTheDocument();
      expect(screen.getByTestId("desktop-skeleton")).toBeInTheDocument();
      expect(screen.queryByText("INC-2024-0001")).not.toBeInTheDocument();
    });

    it("renders error message when isError is true", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({
          documents: [DOC_A],
          isError: true,
          error: new Error("Failed to load"),
        }),
      );
      wireModals();

      render(<ArchivedIncomingDocumentTable />);

      expect(screen.getByText(/Failed to load archived documents: Failed to load/)).toBeInTheDocument();
    });

    it("renders empty message when no documents", () => {
      mockUseTable.mockImplementation(
        makeHookImpl({
          documents: [],
          hasNextPage: false,
        }),
      );
      wireModals();

      render(<ArchivedIncomingDocumentTable />);

      expect(screen.getAllByText("No archived documents match your filters.")).toHaveLength(2);
    });
  });
});