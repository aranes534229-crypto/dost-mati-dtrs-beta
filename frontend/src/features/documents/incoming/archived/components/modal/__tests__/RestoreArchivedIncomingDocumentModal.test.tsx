/**
 * Component (UI) tests for `RestoreArchivedIncomingDocumentModal`.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ArchivedIncomingDocumentRow } from "../../types/archived-incoming-document-row.type";

// ─── Hoisted mocks ───────────────────────────────────────────────────────
const { mockUseRestoreModal } = vi.hoisted(() => ({
  mockUseRestoreModal: vi.fn(),
}));

vi.mock("../../../hooks/use-restore-archived-incoming-document-modal", () => ({
  useRestoreArchivedIncomingDocumentModal: mockUseRestoreModal,
}));

const TEST_DOC: ArchivedIncomingDocumentRow = {
  id: "doc-1",
  trackingNo: "INC-2024-0001",
  subject: "Test Subject",
  documentFrom: "Test Sender",
  archivedAt: "Jan 15, 2024, 10:00 AM",
  archivedByName: "John Doe",
  archivedByPosition: "Admin",
  dateReceived: "2024-01-10",
  raw: {
    id: "doc-1",
    trackingNo: "INC-2024-0001",
    subject: "Test Subject",
    document_from: "Test Sender",
    archived_at: "2024-01-15T10:00:00Z",
    archived_by_name: "John Doe",
    archived_by_position: "Admin",
    date_received: "2024-01-10",
  },
};

function wireModal(overrides: Partial<{
  isRestoring: boolean;
  errorMessage: string | null;
  isStale: boolean;
  handleRestore: () => void;
}> = {}) {
  mockUseRestoreModal.mockReturnValue({
    isRestoring: overrides.isRestoring ?? false,
    errorMessage: overrides.errorMessage ?? null,
    isStale: overrides.isStale ?? false,
    handleRestore: overrides.handleRestore ?? vi.fn(),
  });
}

import RestoreArchivedIncomingDocumentModal from "../RestoreArchivedIncomingDocumentModal";

// ─── Tests ────────────────────────────────────────────────────────────────

describe("RestoreArchivedIncomingDocumentModal (UI)", () => {
  const onClose = vi.fn();

  beforeEach(() => {
    wireModal();
  });

  it("renders the modal header with title", () => {
    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByText("Restore Document")).toBeInTheDocument();
    expect(screen.getByText("Move this document back to active Incoming Documents.")).toBeInTheDocument();
  });

  it("renders the confirmation description", () => {
    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByText("Are you sure you want to restore this document to Incoming Documents")).toBeInTheDocument();
  });

  it("renders document info in the preview box", () => {
    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByText("INC-2024-0001")).toBeInTheDocument();
    expect(screen.getByText("Test Subject")).toBeInTheDocument();
    expect(screen.getByText("Test Sender")).toBeInTheDocument();
  });

  it("shows 'Restore' button when no error", () => {
    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByRole("button", { name: "Restore" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  });

  it("shows 'Try again' button when there is an error", () => {
    wireModal({ errorMessage: "Something went wrong" });

    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Restore" })).not.toBeInTheDocument();
  });

  it("shows error message when error occurs", () => {
    wireModal({ errorMessage: "Failed to restore document" });

    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByText("Failed to restore document")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("calls handleRestore when Restore button is clicked", () => {
    const mockHandleRestore = vi.fn();
    wireModal({ handleRestore: mockHandleRestore });

    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Restore" }));
    expect(mockHandleRestore).toHaveBeenCalledTimes(1);
  });

  it("calls handleRestore when Try again button is clicked", () => {
    const mockHandleRestore = vi.fn();
    wireModal({ errorMessage: "Error", handleRestore: mockHandleRestore });

    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(mockHandleRestore).toHaveBeenCalledTimes(1);
  });

  it("does not call handleRestore when isStale is true", () => {
    const mockHandleRestore = vi.fn();
    wireModal({ isStale: true, handleRestore: mockHandleRestore });

    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(mockHandleRestore).not.toHaveBeenCalled();
  });

  it("shows 'Restoring…' with spinner while restoring", () => {
    wireModal({ isRestoring: true });

    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByRole("button", { name: "Restoring…" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Restoring…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  });

  it("shows 'Close' button instead of 'Cancel' when isStale", () => {
    wireModal({ isStale: true });

    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Restore" })).not.toBeInTheDocument();
  });

  it("closes modal when Cancel is clicked", () => {
    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes modal when X button is clicked", () => {
    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    fireEvent.click(screen.getAllByLabelText("Close modal")[1]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes modal when Close is clicked (isStale)", () => {
    wireModal({ isStale: true });

    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("disables close buttons while restoring", () => {
    wireModal({ isRestoring: true });

    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(screen.getAllByLabelText("Close modal")[1]).toBeDisabled();
  });

  it("is a dialog when no error", () => {
    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("is an alertdialog when there is an error", () => {
    wireModal({ errorMessage: "Error" });

    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("spinner animates when restoring", () => {
    wireModal({ isRestoring: true });

    render(<RestoreArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    const spinner = screen.getByRole("button", { name: "Restoring…" }).querySelector("svg");
    expect(spinner).toHaveClass("animate-spin");
  });
});