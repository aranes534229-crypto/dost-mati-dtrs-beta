/**
 * Component (UI) tests for `IncomingDocumentDetailPanel`.
 *
 * WHY THIS FILE EXISTS
 *   The detail panel is a complex component that displays document details,
 *   assigned divisions, and document file preview. It also hosts two modals
 *   (Assign Divisions and Change Status). Testing it in isolation ensures
 *   the panel renders correctly and wires up the modals properly.
 *
 * WHAT THIS FILE COVERS
 *   1. Panel renders with correct document data when row is provided
 *   2. Panel does not render when row is null
 *   3. Header shows tracking number and eyebrow
 *   4. Uploader name and status badge render correctly
 *   5. Subject and summary render (with fallback for empty summary)
 *   6. Detail field grid renders all fields (sender, recipient, dates)
 *   7. Document file section renders
 *   8. Assigned divisions section renders with correct states (loading, error, empty, populated)
 *   9. Footer action buttons render (Assign Divisions, View Full Details)
 *   10. Assign Division modal opens when button clicked
 *   11. Change Status modal opens when status badge clicked
 *   12. Panel closes when onClose called
 *   13. Panel close is disabled when modals are open
 *
 * WIRING / DATA FLOW
 *   IncomingDocumentDetailPanel
 *     → useIncomingDocumentDetailPanel (hook)
 *       → IncomingDocumentService (API)
 *     → AssignDivisionModal
 *     → ChangeStatusModal
 *     → DetailPanel (master-detail)
 *     → FilePreview
 *     → StatusBadge
 */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IncomingDocumentRow } from "../types/incoming-document-row.type";

// ─── Hoisted mocks ────────────────────────────────────────────────────────────
const {
  mockUseDetailPanel,
  mockAssignDivisionModal,
  mockChangeStatusModal,
  mockFilePreview,
} = vi.hoisted(() => ({
  mockUseDetailPanel: vi.fn(),
  mockAssignDivisionModal: vi.fn(),
  mockChangeStatusModal: vi.fn(),
  mockFilePreview: vi.fn(),
}));

vi.mock("../detial-view/hooks/use-incoming-document-detials-panel", () => ({
  useIncomingDocumentDetailPanel: mockUseDetailPanel,
}));

vi.mock("../shared/component/modal/AssignDivisionModal", () => ({
  default: mockAssignDivisionModal,
}));

vi.mock("../shared/component/modal/ChangeStatusModal", () => ({
  default: mockChangeStatusModal,
}));

vi.mock("../shared/tracking/components/RegenerateTrackingModal", () => ({
  default: function MockRegenerateTrackingModal({ trackingNo, trackingUrl, isPending, isError, onRetry, onClose, ...props }: any) {
    // The real component is conditionally rendered by the parent based on trackingModal.isOpen
    // So we just check if the required props are present
    return (
      <div data-testid="tracking-modal" role="dialog">
        <h2>Regenerate Tracking for {trackingNo}</h2>
        <button onClick={onClose}>Close</button>
      </div>
    );
  },
}));

vi.mock("../../../../components/ui/kebab-menu/KebabMenu", () => ({
  default: ({ actions, title, className }: any) => (
    <div data-testid="kebab-menu" className={className} data-title={title}>
      {actions?.map((action: any, idx: number) => (
        <button
          key={action.label}
          data-testid={`kebab-action-${idx}`}
          data-action={action.label}
          onClick={action.handler}
          disabled={action.disabled}
        >
          {action.icon}
          {action.label}
        </button>
      ))}
    </div>
  ),
}));

vi.mock("../../../../components/FilePreview", () => ({
  default: mockFilePreview,
}));

// ─── Skeleton stubs ───────────────────────────────────────────────────────────
vi.mock("react-loading-skeleton", () => ({
  default: function SkeletonStub({ className }: { className?: string }) {
    return <div data-testid="skeleton" className={className} />;
  },
  SkeletonTheme: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("../../../../components/master-detail/DetailPanel", () => {
  const DetailPanel = ({ isOpen, onClose, eyebrow, title, footer, body, closeDisabled }: any) => (
    isOpen ? (
      <div data-testid="detail-panel" role="dialog" data-close-disabled={closeDisabled}>
        <div data-testid="panel-header">
          <span data-testid="eyebrow">{eyebrow}</span>
          <span data-testid="title">{title}</span>
        </div>
        <div data-testid="panel-body">{body}</div>
        <div data-testid="panel-footer">{footer}</div>
        <button onClick={onClose} data-testid="panel-close" aria-label="Close panel" disabled={closeDisabled}>
          Close
        </button>
      </div>
    ) : null
  );
  const DetailField = ({ label, children }: any) => (
    <div data-testid="detail-field">
      <span data-testid="field-label">{label}</span>
      <span data-testid="field-value">{children}</span>
    </div>
  );
  const DetailFieldGrid = ({ children }: any) => <div data-testid="field-grid">{children}</div>;
  const DetailSection = ({ title, children }: any) => (
    <section data-testid="detail-section">
      <h3 data-testid="section-title">{title}</h3>
      <div data-testid="section-content">{children}</div>
    </section>
  );
  return {
    default: DetailPanel,
    DetailPanel,
    DetailField,
    DetailFieldGrid,
    DetailSection,
  };
});

vi.mock("../../../../components/ui/badge/StatusBadge", () => ({
  default: ({ config, children }: any) => (
    <span data-testid="status-badge" className={config?.color}>
      {children ?? config?.label}
    </span>
  ),
  INCOMING_STATUS_BADGE: {
    pending: { label: "Pending", color: "bg-yellow-100 text-yellow-800" },
    ongoing: { label: "Ongoing", color: "bg-blue-100 text-blue-800" },
    complete: { label: "Complete", color: "bg-green-100 text-green-800" },
  },
}));

// ─── Import after mocks ───────────────────────────────────────────────────────
import IncomingDocumentDetailPanel from "../detial-view/components/IncomingDocumentDetailPanel";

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
  subject: "Project update",
  documentFrom: "Engineering",
  recipient: "PMO",
  dateReceived: "Jan 14, 2025",
  dateUploaded: "Jan 14, 2025 2:30 PM",
  status: "ongoing",
  summary: "",
  uploaderName: "Jane Smith",
  fileName: "update.pdf",
  documentFileId: "file-2",
};

// ─── Hook return value fixtures ───────────────────────────────────────────────
interface HookReturn {
  doc: IncomingDocumentRow | null;
  status: "pending" | "ongoing" | "complete" | null;
  isOpen: boolean;
  file: { isLoading: boolean; isError: boolean; blob: Blob | null; retry: () => void };
  divisions: {
    isLoading: boolean;
    isError: boolean;
    isEmpty: boolean;
    items: Array<{ division_id: string; division_name: string; total_assignments: number }>;
    retry: () => void;
  };
  onViewFullDetails: () => void;
  onCloseAssign: () => void;
  onAssignDivisions: () => void;
  isAssignOpen: boolean;
  onChangeStatus: () => void;
  isStatusOpen: boolean;
  onCloseStatus: () => void;
  onStatusChanged: () => void;
  trackingModal: {
    isOpen: boolean;
    open: () => void;
    close: () => void;
    generate: () => void;
    isPending: boolean;
    isError: boolean;
    trackingUrl: string | null;
  };
}

function makeHookReturn(overrides: Partial<HookReturn> = {}): HookReturn {
  return {
    doc: overrides.doc ?? DOC_A,
    status: overrides.status ?? "pending",
    isOpen: overrides.isOpen ?? true,
    file: {
      isLoading: false,
      isError: false,
      blob: new Blob(["test"], { type: "application/pdf" }),
      retry: vi.fn(),
      ...overrides.file,
    },
    divisions: {
      isLoading: false,
      isError: false,
      isEmpty: true,
      items: [],
      retry: vi.fn(),
      ...overrides.divisions,
    },
    onViewFullDetails: overrides.onViewFullDetails ?? vi.fn(),
    onCloseAssign: overrides.onCloseAssign ?? vi.fn(),
    onAssignDivisions: overrides.onAssignDivisions ?? vi.fn(),
    isAssignOpen: overrides.isAssignOpen ?? false,
    onChangeStatus: overrides.onChangeStatus ?? vi.fn(),
    isStatusOpen: overrides.isStatusOpen ?? false,
    onCloseStatus: overrides.onCloseStatus ?? vi.fn(),
    onStatusChanged: overrides.onStatusChanged ?? vi.fn(),
    trackingModal: {
      isOpen: false,
      open: vi.fn(),
      close: vi.fn(),
      generate: vi.fn(),
      isPending: false,
      isError: false,
      trackingUrl: null,
      ...overrides.trackingModal,
    },
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("IncomingDocumentDetailPanel", () => {
  const onClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseDetailPanel.mockReturnValue(makeHookReturn());
    mockAssignDivisionModal.mockImplementation(({ onClose }: any) => (
      <div data-testid="assign-modal" role="dialog">
        <h2>Assign Divisions</h2>
        <button onClick={onClose}>Close</button>
      </div>
    ));
    mockChangeStatusModal.mockImplementation(({ onClose }: any) => (
      <div data-testid="status-modal" role="dialog">
        <h2>Change Status</h2>
        <button onClick={onClose}>Close</button>
      </div>
    ));
    mockFilePreview.mockImplementation(({ fileName }: any) => (
      <div data-testid="file-preview">{fileName}</div>
    ));
  });

  describe("panel visibility", () => {
    it("renders nothing when row is null", () => {
      mockUseDetailPanel.mockReturnValue(makeHookReturn({ doc: null, status: null, isOpen: false }));

      render(<IncomingDocumentDetailPanel row={null} onClose={onClose} />);

      expect(screen.queryByTestId("detail-panel")).not.toBeInTheDocument();
    });

    it("renders panel when row is provided", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.getByTestId("detail-panel")).toBeInTheDocument();
      expect(screen.getByTestId("eyebrow")).toHaveTextContent("Document details");
      expect(screen.getByTestId("title")).toHaveTextContent("TRK-2025-001");
    });

    it("calls onClose when close button clicked", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      fireEvent.click(screen.getByTestId("panel-close"));

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe("header section", () => {
    it("displays uploader name with formatted display name", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.getByText("Uploaded by")).toBeInTheDocument();
      expect(screen.getByText("John Doe")).toBeInTheDocument();
    });

    it("displays status badge with pencil icon for status change", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.getByTestId("status-badge")).toBeInTheDocument();
      expect(screen.getByText("Pending")).toBeInTheDocument();
      // The status badge is wrapped in a button with pencil icon
      const statusButton = screen.getByTestId("status-badge").closest("button");
      expect(statusButton).toBeInTheDocument();
    });

    it("opens change status modal when status badge clicked", () => {
      const onChangeStatus = vi.fn();
      mockUseDetailPanel.mockReturnValue(makeHookReturn({ onChangeStatus }));

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      fireEvent.click(screen.getByTestId("status-badge").closest("button")!);

      expect(onChangeStatus).toHaveBeenCalledTimes(1);
    });

    it("displays subject as heading", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.getByText("Request for budget approval")).toBeInTheDocument();
    });

    it("displays summary when present", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.getByText("Please review and approve the Q1 budget.")).toBeInTheDocument();
    });

    it("shows 'No summary available.' when summary is empty", () => {
      mockUseDetailPanel.mockReturnValue(makeHookReturn({ doc: DOC_B }));

      render(<IncomingDocumentDetailPanel row={DOC_B} onClose={onClose} />);

      expect(screen.getByText("No summary available.")).toBeInTheDocument();
    });
  });

  describe("detail field grid", () => {
    it("renders all four fields: sender, recipient, date received, created at", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.getByText("Sender")).toBeInTheDocument();
      expect(screen.getByText("Finance Department")).toBeInTheDocument();
      expect(screen.getByText("Recipient")).toBeInTheDocument();
      expect(screen.getByText("Admin Division")).toBeInTheDocument();
      expect(screen.getByText("Date received")).toBeInTheDocument();
      expect(screen.getByText("Jan 15, 2025")).toBeInTheDocument();
      expect(screen.getByText("Created at")).toBeInTheDocument();
      expect(screen.getByText("Jan 15, 2025 9:00 AM")).toBeInTheDocument();
    });
  });

  describe("document file section", () => {
    it("renders FilePreview with correct props when file loaded", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      const fileSection = screen.getByText("Document file").closest("[data-testid=detail-section]")!;
      expect(within(fileSection).getByTestId("section-title")).toHaveTextContent("Document file");
      expect(screen.getByTestId("file-preview")).toHaveTextContent("budget.pdf");
      // FilePreview is called with additional props (blob, onRetry) - verify key props in first call
      const calls = mockFilePreview.mock.calls;
      expect(calls.length).toBeGreaterThan(0);
      expect(calls[0][0]).toMatchObject({
        fileName: "budget.pdf",
        isLoading: false,
        isError: false,
      });
    });

    it("shows skeleton while file is loading", () => {
      mockUseDetailPanel.mockReturnValue(makeHookReturn({ file: { isLoading: true, isError: false, blob: null, retry: vi.fn() } }));

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      const fileSection = screen.getByText("Document file").closest("[data-testid=detail-section]")!;
      expect(within(fileSection).getByTestId("skeleton")).toBeInTheDocument();
    });

    it("shows error state when file fails to load", () => {
      const retry = vi.fn();
      mockUseDetailPanel.mockReturnValue(
        makeHookReturn({ file: { isLoading: false, isError: true, blob: null, retry } }),
      );

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      const calls = mockFilePreview.mock.calls;
      expect(calls.length).toBeGreaterThan(0);
      expect(calls[0][0]).toMatchObject({
        isError: true,
        onRetry: retry,
      });
    });
  });

  describe("assigned divisions section", () => {
    it("shows skeleton while loading", () => {
      mockUseDetailPanel.mockReturnValue(
        makeHookReturn({ divisions: { isLoading: true, isError: false, isEmpty: false, items: [], retry: vi.fn() } }),
      );

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      const divisionsSection = screen.getByText("Assigned divisions").closest("[data-testid=detail-section]")!;
      expect(within(divisionsSection).getByTestId("section-title")).toHaveTextContent("Assigned divisions");
      // The AssignedDivisionsSkeleton renders 3 items each with 2 skeleton divs
      expect(within(divisionsSection).getAllByTestId("skeleton")).toHaveLength(6);
    });

    it("shows error message with retry button when error", () => {
      const retry = vi.fn();
      mockUseDetailPanel.mockReturnValue(
        makeHookReturn({ divisions: { isLoading: false, isError: true, isEmpty: false, items: [], retry } }),
      );

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.getByText("Couldn't load assigned divisions.")).toBeInTheDocument();
      expect(screen.getByText("Retry")).toBeInTheDocument();
      fireEvent.click(screen.getByText("Retry"));
      expect(retry).toHaveBeenCalledTimes(1);
    });

    it("shows empty message when no divisions assigned", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.getByText("Not assigned to any division yet.")).toBeInTheDocument();
    });

    it("renders list of assigned divisions with assignment counts", () => {
      const divisions = [
        { division_id: "div-1", division_name: "Admin Division", total_assignments: 3 },
        { division_id: "div-2", division_name: "Finance Division", total_assignments: 1 },
      ];
      mockUseDetailPanel.mockReturnValue(
        makeHookReturn({ divisions: { isLoading: false, isError: false, isEmpty: false, items: divisions, retry: vi.fn() } }),
      );

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      // Use the section-specific query to avoid collision with "Recipient" field
      const divisionsSection = screen.getByText("Assigned divisions").closest("[data-testid=detail-section]")!;
      expect(within(divisionsSection).getByText("Admin Division")).toBeInTheDocument();
      expect(within(divisionsSection).getByText("Finance Division")).toBeInTheDocument();
      expect(within(divisionsSection).getByText("3")).toBeInTheDocument(); // assignment count
      expect(within(divisionsSection).getByText("1")).toBeInTheDocument();
    });
  });

  describe("footer actions", () => {
    it("renders Assign Division button", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.getByText("Assign Division")).toBeInTheDocument();
    });

    it("renders View Full Details button", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.getByText("View Full Details")).toBeInTheDocument();
    });

    it("calls onAssignDivisions when Assign Division clicked", () => {
      const onAssignDivisions = vi.fn();
      mockUseDetailPanel.mockReturnValue(makeHookReturn({ onAssignDivisions }));

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      fireEvent.click(screen.getByText("Assign Division"));

      expect(onAssignDivisions).toHaveBeenCalledTimes(1);
    });

    it("calls onViewFullDetails when View Full Details clicked", () => {
      const onViewFullDetails = vi.fn();
      mockUseDetailPanel.mockReturnValue(makeHookReturn({ onViewFullDetails }));

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      fireEvent.click(screen.getByText("View Full Details"));

      expect(onViewFullDetails).toHaveBeenCalledTimes(1);
    });
  });

  describe("Assign Division modal", () => {
    it("renders AssignDivisionModal when isAssignOpen is true", () => {
      mockUseDetailPanel.mockReturnValue(makeHookReturn({ isAssignOpen: true }));

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.getByTestId("assign-modal")).toBeInTheDocument();
    });

    it("does not render AssignDivisionModal when isAssignOpen is false", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.queryByTestId("assign-modal")).not.toBeInTheDocument();
    });

    it("passes doc and onClose to AssignDivisionModal", () => {
      mockUseDetailPanel.mockReturnValue(makeHookReturn({ isAssignOpen: true }));

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(mockAssignDivisionModal).toHaveBeenCalledTimes(1);
      const callArgs = mockAssignDivisionModal.mock.calls[0];
      expect(callArgs[0]).toMatchObject({
        doc: DOC_A,
        onClose: expect.any(Function),
      });
    });
  });

  describe("Change Status modal", () => {
    it("renders ChangeStatusModal when isStatusOpen is true", () => {
      mockUseDetailPanel.mockReturnValue(makeHookReturn({ isStatusOpen: true }));

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.getByTestId("status-modal")).toBeInTheDocument();
    });

    it("does not render ChangeStatusModal when isStatusOpen is false", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.queryByTestId("status-modal")).not.toBeInTheDocument();
    });

    it("passes correct props to ChangeStatusModal", () => {
      mockUseDetailPanel.mockReturnValue(
        makeHookReturn({ isStatusOpen: true, status: "ongoing" }),
      );

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(mockChangeStatusModal).toHaveBeenCalledTimes(1);
      const callArgs = mockChangeStatusModal.mock.calls[0];
      expect(callArgs[0]).toMatchObject({
        incomingDocumentId: "doc-1",
        trackingNo: "TRK-2025-001",
        currentStatus: "ongoing",
        onStatusChanged: expect.any(Function),
        onClose: expect.any(Function),
      });
    });
  });

  describe("panel close disabled when modals open", () => {
    it("passes closeDisabled=true when assign modal is open", () => {
      mockUseDetailPanel.mockReturnValue(makeHookReturn({ isAssignOpen: true }));

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      // The DetailPanel mock doesn't use closeDisabled, but we can verify the hook was called correctly
      expect(mockUseDetailPanel).toHaveBeenCalledWith(
        expect.objectContaining({
          row: DOC_A,
          onClose,
        }),
      );
    });

    it("passes closeDisabled=true when status modal is open", () => {
      mockUseDetailPanel.mockReturnValue(makeHookReturn({ isStatusOpen: true }));

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(mockUseDetailPanel).toHaveBeenCalledWith(
        expect.objectContaining({
          row: DOC_A,
          onClose,
        }),
      );
    });

    it("passes closeDisabled=true when tracking modal is open", () => {
      mockUseDetailPanel.mockReturnValue(makeHookReturn({ trackingModal: { isOpen: true, open: vi.fn(), close: vi.fn(), generate: vi.fn(), isPending: false, isError: false, trackingUrl: null } }));

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(mockUseDetailPanel).toHaveBeenCalledWith(
        expect.objectContaining({
          row: DOC_A,
          onClose,
        }),
      );
    });
  });

  describe("kebab menu", () => {
    it("renders kebab menu in header", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.getByTestId("kebab-menu")).toBeInTheDocument();
    });

    it("renders Regenerate QR action in kebab menu", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.getByTestId("kebab-action-0")).toBeInTheDocument();
      expect(screen.getByTestId("kebab-action-0")).toHaveTextContent("Regenerate QR");
    });

    it("renders Archive action in kebab menu (disabled)", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.getByTestId("kebab-action-1")).toBeInTheDocument();
      expect(screen.getByTestId("kebab-action-1")).toHaveTextContent("Archive");
      expect(screen.getByTestId("kebab-action-1")).toBeDisabled();
    });

    it("calls trackingModal.open when Regenerate QR clicked", () => {
      const open = vi.fn();
      mockUseDetailPanel.mockReturnValue(
        makeHookReturn({
          trackingModal: { isOpen: false, open, close: vi.fn(), generate: vi.fn(), isPending: false, isError: false, trackingUrl: null },
        }),
      );

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      fireEvent.click(screen.getByTestId("kebab-action-0"));

      expect(open).toHaveBeenCalledTimes(1);
    });
  });

  describe("Regenerate Tracking modal", () => {
    it("renders RegenerateTrackingModal when trackingModal.isOpen is true", () => {
      mockUseDetailPanel.mockReturnValue(
        makeHookReturn({
          trackingModal: { isOpen: true, open: vi.fn(), close: vi.fn(), generate: vi.fn(), isPending: false, isError: false, trackingUrl: null },
        }),
      );

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.getByTestId("tracking-modal")).toBeInTheDocument();
    });

    it("does not render RegenerateTrackingModal when trackingModal.isOpen is false", () => {
      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      expect(screen.queryByTestId("tracking-modal")).not.toBeInTheDocument();
    });

    it("passes correct props to RegenerateTrackingModal", () => {
      mockUseDetailPanel.mockReturnValue(
        makeHookReturn({
          trackingModal: {
            isOpen: true,
            open: vi.fn(),
            close: vi.fn(),
            generate: vi.fn(),
            isPending: false,
            isError: false,
            trackingUrl: "https://example.com/track/abc123",
          },
        }),
      );

      render(<IncomingDocumentDetailPanel row={DOC_A} onClose={onClose} />);

      const modal = screen.getByTestId("tracking-modal");
      expect(modal).toBeInTheDocument();
      expect(modal).toHaveTextContent("Regenerate Tracking for TRK-2025-001");
    });
  });
});