/**
 * Unit tests for `PublicTrackingPage` — the public document tracking page.
 *
 * THE COMPONENT (public-tracking/component/PublicTrackingPage.tsx):
 *
 *   Renders a public tracking page that displays document status based on a
 *   tracking token in the URL. All data and side-effects come from the
 *   `useTrackingPage` hook (react-query).
 *
 *   Props: None (reads token from URL params via react-router).
 *
 *   Behavior:
 *     - Shows PageMeta with title "Track Document | Document Tracking System"
 *     - Shows TrackingHeader with logo and office name
 *     - While loading: shows TrackingSkeleton
 *     - On error: shows TrackingError with appropriate error kind
 *     - On success: shows TrackingContent with document data
 *     - Always shows footer disclaimer text
 *
 * ─── MOCKING STRATEGY ─────────────────────────────────────────────────────────
 *
 *   The `useTrackingPage` hook is mocked so the page receives controlled
 *   state (loading, error, data, etc.) without touching react-query/network.
 *
 *   react-router's `useParams` is mocked via the hook mock since the hook
 *   internally uses `useParams`.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { HelmetProvider } from "react-helmet-async";

import PublicTrackingPage from "../component/PublicTrackingPage";

function renderWithHelmet(ui: React.ReactElement) {
  return render(<HelmetProvider>{ui}</HelmetProvider>);
}

/* ─── Mocks ─────────────────────────────────────────────────────────────────── */

const {
  mockUseTrackingPage,
  mockTrackingHeader,
  mockTrackingSkeleton,
  mockTrackingError,
  mockTrackingContent,
} = vi.hoisted(() => ({
  mockUseTrackingPage: vi.fn(),
  mockTrackingHeader: vi.fn(),
  mockTrackingSkeleton: vi.fn(),
  mockTrackingError: vi.fn(),
  mockTrackingContent: vi.fn(),
}));

vi.mock("../hooks/use-tracking-page", () => ({
  useTrackingPage: mockUseTrackingPage,
}));

vi.mock("../component/TrackingHeader", () => ({
  default: mockTrackingHeader,
}));

vi.mock("../component/TrackingSekeleton", () => ({
  default: mockTrackingSkeleton,
}));

vi.mock("../component/TrackingError", () => ({
  default: mockTrackingError,
}));

vi.mock("../component/TrackingContent", () => ({
  default: mockTrackingContent,
}));

vi.mock("react-router", () => ({
  useParams: () => ({ token: "test-token" }),
}));

/* ─── Stub implementations ──────────────────────────────────────────────────── */

function makeMockUseTrackingPageReturn(overrides: Record<string, unknown> = {}) {
  return {
    token: "test-token",
    data: null,
    statusInfo: null,
    errorKind: null,
    errorMessage: null,
    isLoading: false,
    isRefreshing: false,
    lastCheckedAt: null,
    refresh: vi.fn(),
    ...overrides,
  };
}

function makeTrackingSkeleton() {
  return (
    <div data-testid="tracking-skeleton" aria-busy="true" aria-label="Loading document status">
      <div className="space-y-4">Loading...</div>
    </div>
  );
}

function makeTrackingError({ kind, message, onRetry }: { kind: string; message?: string | null; onRetry: () => void }) {
  const labels: Record<string, string> = {
    "invalid-link": "This tracking link isn't valid",
    "rate-limited": "Please wait a moment",
    "unavailable": "We couldn't load the status",
  };
  return (
    <div data-testid="tracking-error" role="alert">
      <h1>{labels[kind] || "Error"}</h1>
      <p>{message || "An error occurred"}</p>
      {kind !== "invalid-link" && (
        <button onClick={onRetry} data-testid="retry-button">
          Try again
        </button>
      )}
    </div>
  );
}

function makeTrackingContent(props: Record<string, unknown>) {
  return (
    <div data-testid="tracking-content">
      <div data-testid="status-banner">Status Banner</div>
      <div data-testid="progress-tracker">Progress Tracker</div>
      <div data-testid="document-card">Document Card</div>
      <div data-testid="tracking-details">Tracking Details</div>
      <div data-testid="refresh-bar">Refresh Bar</div>
    </div>
  );
}

function makeTrackingHeader() {
  return (
    <header data-testid="tracking-header" className="border-b border-gray-100 bg-white">
      <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div data-testid="company-logo">Logo</div>
        <div className="leading-tight">
          <p className="text-theme-sm font-semibold text-gray-800">Document Tracking System</p>
          <p className="text-[11px] text-gray-400">Provincial Engineering Office</p>
        </div>
      </div>
    </header>
  );
}

/* ─── Fixtures ─────────────────────────────────────────────────────────────── */

const QUEUE_TRACKING_DATA = {
  status: "queue" as const,
  document_file: {
    id: "file-1",
    file_name: "document.pdf",
  },
  queue: {
    id: "queue-1",
    status: "PENDING" as const,
    created_at: "2025-01-15T09:00:00.000Z",
  },
};

const INVALIDATED_TRACKING_DATA = {
  status: "invalidated" as const,
  document_file: {
    id: "file-1",
    file_name: "document.pdf",
  },
  invalidation_response: {
    response: "Document format not supported.",
    created_at: "2025-01-15T10:00:00.000Z",
  },
};

const INCOMING_TRACKING_DATA = {
  status: "incoming" as const,
  document_file: {
    id: "file-1",
    file_name: "document.pdf",
    code: "DOC-2025-001",
  },
  incoming_document: {
    id: "doc-1",
    subject: "Request for budget approval",
    document_from: "Finance Department",
    recipient: "Admin Division",
    date_received: "2025-01-15",
    status: "pending" as const,
    updated_at: "2025-01-15T09:30:00.000Z",
  },
  first_status_history: {
    status_from: "pending" as const,
    status_to: "pending" as const,
    remarks: null,
    created_at: "2025-01-15T09:00:00.000Z",
  },
};

/* ─── Tests ─────────────────────────────────────────────────────────────────── */

describe("PublicTrackingPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockTrackingHeader.mockImplementation(makeTrackingHeader);
    mockTrackingSkeleton.mockImplementation(makeTrackingSkeleton);
    mockTrackingError.mockImplementation(makeTrackingError);
    mockTrackingContent.mockImplementation(makeTrackingContent);
  });

  describe("page meta", () => {
    it("renders without crashing (PageMeta renders internally)", () => {
      mockUseTrackingPage.mockReturnValue(makeMockUseTrackingPageReturn());

      // Just verify the component renders without error
      const { container } = renderWithHelmet(<PublicTrackingPage />);
      expect(container).toBeInTheDocument();
    });
  });

  describe("header", () => {
    it("renders TrackingHeader with logo and office name", () => {
      mockUseTrackingPage.mockReturnValue(makeMockUseTrackingPageReturn());

      renderWithHelmet(<PublicTrackingPage />);

      expect(screen.getByTestId("tracking-header")).toBeInTheDocument();
      expect(screen.getByTestId("company-logo")).toBeInTheDocument();
      expect(screen.getByText("Document Tracking System")).toBeInTheDocument();
      expect(screen.getByText("Provincial Engineering Office")).toBeInTheDocument();
    });
  });

  describe("loading state", () => {
    it("shows TrackingSkeleton while loading", () => {
      mockUseTrackingPage.mockReturnValue(
        makeMockUseTrackingPageReturn({
          isLoading: true,
        })
      );

      renderWithHelmet(<PublicTrackingPage />);

      expect(screen.getByTestId("tracking-skeleton")).toBeInTheDocument();
      expect(screen.getByTestId("tracking-skeleton")).toHaveAttribute("aria-busy", "true");
      expect(screen.queryByTestId("tracking-error")).not.toBeInTheDocument();
      expect(screen.queryByTestId("tracking-content")).not.toBeInTheDocument();
    });
  });

  describe("error states", () => {
    it("shows TrackingError with invalid-link kind when token is missing", () => {
      mockUseTrackingPage.mockReturnValue(
        makeMockUseTrackingPageReturn({
          token: "",
          errorKind: "invalid-link",
        })
      );

      renderWithHelmet(<PublicTrackingPage />);

      expect(screen.getByTestId("tracking-error")).toBeInTheDocument();
      expect(screen.getByText("This tracking link isn't valid")).toBeInTheDocument();
      expect(screen.queryByTestId("retry-button")).not.toBeInTheDocument();
    });

    it("shows TrackingError with invalid-link kind and server message when 404", () => {
      mockUseTrackingPage.mockReturnValue(
        makeMockUseTrackingPageReturn({
          errorKind: "invalid-link",
          errorMessage: "This tracking link is invalid or has expired.",
        })
      );

      renderWithHelmet(<PublicTrackingPage />);

      expect(screen.getByTestId("tracking-error")).toBeInTheDocument();
      expect(screen.getByText("This tracking link is invalid or has expired.")).toBeInTheDocument();
      expect(screen.queryByTestId("retry-button")).not.toBeInTheDocument();
    });

    it("shows TrackingError with rate-limited kind and retry button", () => {
      mockUseTrackingPage.mockReturnValue(
        makeMockUseTrackingPageReturn({
          errorKind: "rate-limited",
        })
      );

      renderWithHelmet(<PublicTrackingPage />);

      expect(screen.getByTestId("tracking-error")).toBeInTheDocument();
      expect(screen.getByText("Please wait a moment")).toBeInTheDocument();
      expect(screen.getByTestId("retry-button")).toBeInTheDocument();
      expect(screen.getByText("Try again")).toBeInTheDocument();
    });

    it("shows TrackingError with unavailable kind and retry button", () => {
      mockUseTrackingPage.mockReturnValue(
        makeMockUseTrackingPageReturn({
          errorKind: "unavailable",
        })
      );

      renderWithHelmet(<PublicTrackingPage />);

      expect(screen.getByTestId("tracking-error")).toBeInTheDocument();
      expect(screen.getByText("We couldn't load the status")).toBeInTheDocument();
      expect(screen.getByTestId("retry-button")).toBeInTheDocument();
      expect(screen.getByText("Try again")).toBeInTheDocument();
    });

    it("calls refresh when retry button is clicked for rate-limited", () => {
      const refresh = vi.fn();
      mockUseTrackingPage.mockReturnValue(
        makeMockUseTrackingPageReturn({
          errorKind: "rate-limited",
          refresh,
        })
      );

      renderWithHelmet(<PublicTrackingPage />);

      fireEvent.click(screen.getByTestId("retry-button"));

      expect(refresh).toHaveBeenCalledTimes(1);
    });

    it("calls refresh when retry button is clicked for unavailable", () => {
      const refresh = vi.fn();
      mockUseTrackingPage.mockReturnValue(
        makeMockUseTrackingPageReturn({
          errorKind: "unavailable",
          refresh,
        })
      );

      renderWithHelmet(<PublicTrackingPage />);

      fireEvent.click(screen.getByTestId("retry-button"));

      expect(refresh).toHaveBeenCalledTimes(1);
    });
  });

  describe("success states - queue status", () => {
    it("shows TrackingContent with queue data", () => {
      mockUseTrackingPage.mockReturnValue(
        makeMockUseTrackingPageReturn({
          data: QUEUE_TRACKING_DATA,
          statusInfo: {
            tone: "warning",
            icon: {} as React.ElementType,
            label: "Under Review",
            title: "Your document is being reviewed",
            description: "The office received your upload and is checking it.",
            step: 0,
            finished: false,
          },
        })
      );

      renderWithHelmet(<PublicTrackingPage />);

      expect(screen.getByTestId("tracking-content")).toBeInTheDocument();
      expect(screen.getByTestId("status-banner")).toBeInTheDocument();
      expect(screen.getByTestId("progress-tracker")).toBeInTheDocument();
      expect(screen.getByTestId("document-card")).toBeInTheDocument();
      expect(screen.getByTestId("tracking-details")).toBeInTheDocument();
      expect(screen.getByTestId("refresh-bar")).toBeInTheDocument();
    });

    it("passes correct props to TrackingContent for queue status", () => {
      const statusInfo = {
        tone: "warning" as const,
        icon: {} as React.ElementType,
        label: "Under Review",
        title: "Your document is being reviewed",
        description: "The office received your upload and is checking it.",
        step: 0,
        finished: false,
      };
      mockUseTrackingPage.mockReturnValue(
        makeMockUseTrackingPageReturn({
          token: "test-token",
          data: QUEUE_TRACKING_DATA,
          statusInfo,
          lastCheckedAt: "2025-01-15T09:00:00.000Z",
          isRefreshing: false,
          refresh: vi.fn(),
        })
      );

      renderWithHelmet(<PublicTrackingPage />);

      expect(mockTrackingContent).toHaveBeenCalledTimes(1);
      const props = mockTrackingContent.mock.calls[0][0];
      expect(props.token).toBe("test-token");
      expect(props.data).toEqual(QUEUE_TRACKING_DATA);
      expect(props.info).toEqual(statusInfo);
      expect(props.lastCheckedAt).toBe("2025-01-15T09:00:00.000Z");
      expect(props.isRefreshing).toBe(false);
      expect(typeof props.onRefresh).toBe("function");
    });
  });

  describe("success states - invalidated status", () => {
    it("shows TrackingContent with invalidated data", () => {
      mockUseTrackingPage.mockReturnValue(
        makeMockUseTrackingPageReturn({
          data: INVALIDATED_TRACKING_DATA,
          statusInfo: {
            tone: "danger",
            icon: {} as React.ElementType,
            label: "Needs Attention",
            title: "Your document could not be accepted",
            description: "Please read the message from the office below.",
            step: null,
            finished: false,
          },
        })
      );

      renderWithHelmet(<PublicTrackingPage />);

      expect(screen.getByTestId("tracking-content")).toBeInTheDocument();
    });

    it("passes correct props to TrackingContent for invalidated status", () => {
      const statusInfo = {
        tone: "danger" as const,
        icon: {} as React.ElementType,
        label: "Needs Attention",
        title: "Your document could not be accepted",
        description: "Please read the message from the office below.",
        step: null,
        finished: false,
      };
      mockUseTrackingPage.mockReturnValue(
        makeMockUseTrackingPageReturn({
          token: "test-token",
          data: INVALIDATED_TRACKING_DATA,
          statusInfo,
          lastCheckedAt: "2025-01-15T10:00:00.000Z",
          isRefreshing: false,
          refresh: vi.fn(),
        })
      );

      renderWithHelmet(<PublicTrackingPage />);

      expect(mockTrackingContent).toHaveBeenCalledTimes(1);
      const props = mockTrackingContent.mock.calls[0][0];
      expect(props.token).toBe("test-token");
      expect(props.data).toEqual(INVALIDATED_TRACKING_DATA);
      expect(props.info).toEqual(statusInfo);
    });
  });

  describe("success states - incoming status", () => {
    it("shows TrackingContent with incoming data", () => {
      mockUseTrackingPage.mockReturnValue(
        makeMockUseTrackingPageReturn({
          data: INCOMING_TRACKING_DATA,
          statusInfo: {
            tone: "info",
            icon: {} as React.ElementType,
            label: "Received",
            title: "Your document has been received",
            description: "It is logged with the office and waiting to be assigned.",
            step: 1,
            finished: false,
          },
        })
      );

      renderWithHelmet(<PublicTrackingPage />);

      expect(screen.getByTestId("tracking-content")).toBeInTheDocument();
    });

    it("passes correct props to TrackingContent for incoming status", () => {
      const statusInfo = {
        tone: "info" as const,
        icon: {} as React.ElementType,
        label: "Received",
        title: "Your document has been received",
        description: "It is logged with the office and waiting to be assigned.",
        step: 1,
        finished: false,
      };
      mockUseTrackingPage.mockReturnValue(
        makeMockUseTrackingPageReturn({
          token: "test-token",
          data: INCOMING_TRACKING_DATA,
          statusInfo,
          lastCheckedAt: "2025-01-15T09:30:00.000Z",
          isRefreshing: false,
          refresh: vi.fn(),
        })
      );

      renderWithHelmet(<PublicTrackingPage />);

      expect(mockTrackingContent).toHaveBeenCalledTimes(1);
      const props = mockTrackingContent.mock.calls[0][0];
      expect(props.token).toBe("test-token");
      expect(props.data).toEqual(INCOMING_TRACKING_DATA);
      expect(props.info).toEqual(statusInfo);
    });

    it("passes isRefreshing=true when query is fetching", () => {
      mockUseTrackingPage.mockReturnValue(
        makeMockUseTrackingPageReturn({
          data: INCOMING_TRACKING_DATA,
          statusInfo: {
            tone: "info",
            icon: {} as React.ElementType,
            label: "Received",
            title: "Your document has been received",
            description: "It is logged with the office and waiting to be assigned.",
            step: 1,
            finished: false,
          },
          isRefreshing: true,
        })
      );

      renderWithHelmet(<PublicTrackingPage />);

      const props = mockTrackingContent.mock.calls[0][0];
      expect(props.isRefreshing).toBe(true);
    });
  });

  describe("footer disclaimer", () => {
    it("shows read-only tracking disclaimer text", () => {
      mockUseTrackingPage.mockReturnValue(makeMockUseTrackingPageReturn());

      renderWithHelmet(<PublicTrackingPage />);

      expect(
        screen.getByText("This is a read-only tracking page. For concerns about your document, please contact the Provincial Engineering Office.")
      ).toBeInTheDocument();
    });

    it("shows disclaimer in all states (loading, error, success)", () => {
      // Loading state
      mockUseTrackingPage.mockReturnValue(makeMockUseTrackingPageReturn({ isLoading: true }));
      const { unmount: unmount1 } = renderWithHelmet(<PublicTrackingPage />);
      expect(screen.getAllByText(/read-only tracking page/)).toHaveLength(1);
      unmount1();

      // Error state
      mockUseTrackingPage.mockReturnValue(makeMockUseTrackingPageReturn({ errorKind: "unavailable" }));
      const { unmount: unmount2 } = renderWithHelmet(<PublicTrackingPage />);
      expect(screen.getAllByText(/read-only tracking page/)).toHaveLength(1);
      unmount2();

      // Success state
      mockUseTrackingPage.mockReturnValue(
        makeMockUseTrackingPageReturn({
          data: INCOMING_TRACKING_DATA,
          statusInfo: {
            tone: "info",
            icon: {} as React.ElementType,
            label: "Received",
            title: "Your document has been received",
            description: "It is logged with the office and waiting to be assigned.",
            step: 1,
            finished: false,
          },
        })
      );
      const { unmount: unmount3 } = renderWithHelmet(<PublicTrackingPage />);
      expect(screen.getAllByText(/read-only tracking page/)).toHaveLength(1);
      unmount3();
    });
  });

  describe("layout structure", () => {
    it("renders main content within max-w-5xl container", () => {
      mockUseTrackingPage.mockReturnValue(makeMockUseTrackingPageReturn());

      const { container } = renderWithHelmet(<PublicTrackingPage />);

      const main = container.querySelector("main");
      expect(main).toHaveClass("mx-auto");
      expect(main).toHaveClass("w-full");
      expect(main).toHaveClass("max-w-5xl");
    });
  });
});