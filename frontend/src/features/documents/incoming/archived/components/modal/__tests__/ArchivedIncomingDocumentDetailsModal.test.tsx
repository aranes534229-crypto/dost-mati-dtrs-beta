/**
 * Component (UI) tests for `ArchivedIncomingDocumentDetailsModal`.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ArchivedIncomingDocumentResponse } from "../../types/archived-incoming-document.types";

// ─── Hoisted mocks ───────────────────────────────────────────────────────
const { mockUseDetailsModal } = vi.hoisted(() => ({
  mockUseDetailsModal: vi.fn(),
}));

vi.mock("../../../hooks/use-archived-incoming-document-details.modal", () => ({
  useArchivedIncomingDocumentDetailsModal: mockUseDetailsModal,
}));

// Mock the components used by the modal
vi.mock("../../../../../../../components/ui/badge/StatusBadge", () => ({
  default: function StatusBadgeStub({ config }: { config: { label: string } }) {
    return <span data-testid="status-badge">{config.label}</span>;
  },
}));

vi.mock("../../../../../../../components/common/UserAvatar", () => ({
  default: function UserAvatarStub({ name }: { name: string | null }) {
    return <span data-testid="user-avatar">{name ?? "Unknown"}</span>;
  },
}));

vi.mock("../../../../../../../icons", () => ({
  CopyIcon: function CopyIconStub() {
    return <svg data-testid="copy-icon" />;
  },
}));

vi.mock("../../../shared/component/UserTag", () => ({
  default: function UserTagStub({ person, showPosition }: { person: { full_name: string; position?: string | null } | null; showPosition?: boolean }) {
    return (
      <span data-testid="user-tag">
        {person?.full_name ?? "User not available"}
        {showPosition && person?.position && ` · ${person.position}`}
      </span>
    );
  },
}));

// ─── Fixtures ────────────────────────────────────────────────────────────
const RAW_DOC: ArchivedIncomingDocumentResponse = {
  id: "doc-1",
  code: "INC-2024-0001",
  subject: "Test Subject",
  document_from: "Test Sender",
  recipient: "Test Recipient",
  date_received: "2024-01-10",
  file_name: "test.pdf",
  summary: "Test summary content",
  status: "complete",
  created_at: "2024-01-15T10:00:00Z",
  updated_at: "2024-01-15T10:00:00Z",
  archived_at: "2024-01-15T14:00:00Z",
  archived_by_id: "user-1",
  archived_by_name: "John Doe",
  archived_by_position: "Admin",
  uploader_id: "user-2",
  uploader_name: "Jane Smith",
  uploader_position: "Receiver",
};

function wireModal(overrides: Partial<{
  statusConfig: object | null;
  dateReceived: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string;
  uploader: object | null;
  archivedBy: object | null;
  copiedKey: string | null;
}> = {}) {
  mockUseDetailsModal.mockReturnValue({
    statusConfig: overrides.statusConfig !== undefined ? overrides.statusConfig : { color: "success", label: "Complete" },
    dateReceived: overrides.dateReceived ?? "Jan 10, 2024",
    createdAt: overrides.createdAt ?? "Jan 15, 2024, 10:00 AM",
    updatedAt: overrides.updatedAt ?? "Jan 15, 2024, 11:00 AM",
    archivedAt: overrides.archivedAt ?? "Jan 15, 2024, 02:00 PM",
    uploader: overrides.uploader !== undefined ? overrides.uploader : { id: "user-2", full_name: "Jane Smith", position: "Receiver" },
    archivedBy: overrides.archivedBy !== undefined ? overrides.archivedBy : { id: "user-1", full_name: "John Doe", position: "Admin" },
    copiedKey: overrides.copiedKey !== undefined ? overrides.copiedKey : null,
    copy: overrides.copy ?? vi.fn(),
    EMPTY: "—",
  });
}

import ArchivedIncomingDocumentDetailsModal from "../ArchivedIncomingDocumentDetailsModal";

// ─── Tests ────────────────────────────────────────────────────────────────

describe("ArchivedIncomingDocumentDetailsModal (UI)", () => {
  const onClose = vi.fn();

  beforeEach(() => {
    wireModal();
  });

  it("renders the modal header with title and code", () => {
    render(<ArchivedIncomingDocumentDetailsModal document={RAW_DOC} onClose={onClose} />);

    expect(screen.getByText("Archived Document Details")).toBeInTheDocument();
    expect(screen.getByText("INC-2024-0001")).toBeInTheDocument();
  });

  it("renders the status badge", () => {
    render(<ArchivedIncomingDocumentDetailsModal document={RAW_DOC} onClose={onClose} />);

    expect(screen.getByText("Complete")).toBeInTheDocument();
  });

  it("renders the copy tracking number button", () => {
    render(<ArchivedIncomingDocumentDetailsModal document={RAW_DOC} onClose={onClose} />);

    const copyBtn = screen.getByLabelText("Copy tracking no.");
    expect(copyBtn).toBeInTheDocument();
    expect(copyBtn).toBeEnabled();
  });

  it("shows 'Copied' text after copy button is clicked", async () => {
    wireModal({ copiedKey: "tracking no." });
    render(<ArchivedIncomingDocumentDetailsModal document={RAW_DOC} onClose={onClose} />);

    expect(screen.getByText("Copied")).toBeInTheDocument();
  });

  it("renders subject in body", () => {
    render(<ArchivedIncomingDocumentDetailsModal document={RAW_DOC} onClose={onClose} />);

    expect(screen.getByText("Test Subject")).toBeInTheDocument();
  });

  it("renders Document section with all fields", () => {
    render(<ArchivedIncomingDocumentDetailsModal document={RAW_DOC} onClose={onClose} />);

    expect(screen.getByText("Document")).toBeInTheDocument();
    expect(screen.getByText("Test Sender")).toBeInTheDocument();
    expect(screen.getByText("Test Recipient")).toBeInTheDocument();
    expect(screen.getByText("Jan 10, 2024")).toBeInTheDocument();
    expect(screen.getByText("test.pdf")).toBeInTheDocument();
    expect(screen.getByText("Test summary content")).toBeInTheDocument();
  });

  it("renders Activity section with archived by and uploaded by", () => {
    render(<ArchivedIncomingDocumentDetailsModal document={RAW_DOC} onClose={onClose} />);

    expect(screen.getByText("Activity")).toBeInTheDocument();
    expect(screen.getByText("Archived By")).toBeInTheDocument();
    expect(screen.getAllByText("John Doe")).toHaveLength(2); // archived by + avatar stub
    expect(screen.getByText("Admin")).toBeInTheDocument();
    expect(screen.getByText("Archived At")).toBeInTheDocument();
    expect(screen.getByText("Jan 15, 2024, 02:00 PM")).toBeInTheDocument();
    expect(screen.getByText("Uploaded By")).toBeInTheDocument();
    expect(screen.getAllByText("Jane Smith")).toHaveLength(2); // uploaded by + avatar stub
    expect(screen.getByText("Receiver")).toBeInTheDocument();
    expect(screen.getByText("Uploaded At")).toBeInTheDocument();
    expect(screen.getByText("Jan 15, 2024, 10:00 AM")).toBeInTheDocument();
    expect(screen.getByText("Last Updated")).toBeInTheDocument();
  });

  it("shows '—' for missing optional fields", () => {
    const docWithoutOptional: ArchivedIncomingDocumentResponse = {
      ...RAW_DOC,
      summary: null,
      archived_by_position: null,
      uploader_position: null,
    };
    wireModal({ archivedBy: { id: "user-1", full_name: "John Doe", position: null } });

    render(<ArchivedIncomingDocumentDetailsModal document={docWithoutOptional} onClose={onClose} />);

    expect(screen.getAllByText("—")).toHaveLength(1); // summary only
  });

  it("closes modal when Close button is clicked", () => {
    render(<ArchivedIncomingDocumentDetailsModal document={RAW_DOC} onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes modal when X button in header is clicked", () => {
    render(<ArchivedIncomingDocumentDetailsModal document={RAW_DOC} onClose={onClose} />);

    fireEvent.click(screen.getAllByLabelText("Close modal")[1]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls copy function when copy button is clicked", () => {
    const mockCopy = vi.fn();
    wireModal({ copy: mockCopy });

    render(<ArchivedIncomingDocumentDetailsModal document={RAW_DOC} onClose={onClose} />);

    fireEvent.click(screen.getByLabelText("Copy tracking no."));
    expect(mockCopy).toHaveBeenCalledWith("tracking no.", "INC-2024-0001");
  });

  it("renders without status badge when statusConfig is null", () => {
    wireModal({ statusConfig: null });
    render(<ArchivedIncomingDocumentDetailsModal document={RAW_DOC} onClose={onClose} />);

    expect(screen.getByText("complete")).toBeInTheDocument(); // Falls back to raw status
  });

  it("shows user not available when archivedBy/uploader is null", () => {
    wireModal({ uploader: null, archivedBy: null });

    render(<ArchivedIncomingDocumentDetailsModal document={RAW_DOC} onClose={onClose} />);

    expect(screen.getAllByText("User not available")).toHaveLength(2);
  });
});