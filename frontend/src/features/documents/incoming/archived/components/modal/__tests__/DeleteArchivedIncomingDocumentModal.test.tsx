/**
 * Component (UI) tests for `DeleteArchivedIncomingDocumentModal`.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ArchivedIncomingDocumentRow } from "../../types/archived-incoming-document-row.type";

// ─── Hoisted mocks ───────────────────────────────────────────────────────
const { mockUseDeleteModal } = vi.hoisted(() => ({
  mockUseDeleteModal: vi.fn(),
}));

vi.mock("../../hooks/use-delete-archived-incoming-document-modal", () => ({
  useDeleteArchivedIncomingDocumentModal: mockUseDeleteModal,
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
  isDeleting: boolean;
  confirmText: string;
  setConfirmText: () => void;
  isConfirmed: boolean;
  handleDelete: () => void;
}> = {}) {
  mockUseDeleteModal.mockReturnValue({
    isDeleting: overrides.isDeleting ?? false,
    confirmText: overrides.confirmText ?? "",
    setConfirmText: overrides.setConfirmText ?? vi.fn(),
    isConfirmed: overrides.isConfirmed ?? false,
    handleDelete: overrides.handleDelete ?? vi.fn(),
  });
}

import DeleteArchivedIncomingDocumentModal from "../DeleteArchivedIncomingDocumentModal";

// ─── Tests ────────────────────────────────────────────────────────────────

describe("DeleteArchivedIncomingDocumentModal (UI)", () => {
  const onClose = vi.fn();

  beforeEach(() => {
    wireModal();
  });

  it("renders the modal header with title", () => {
    render(<DeleteArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByText("Delete Document")).toBeInTheDocument();
    expect(screen.getByText("This action cannot be undone.")).toBeInTheDocument();
  });

  it("renders the warning description", () => {
    render(<DeleteArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByText("This will permanently delete the document and its uploaded file. It cannot be")).toBeInTheDocument();
    expect(screen.getByText("recovered or restored.")).toBeInTheDocument();
  });

  it("renders document info in the preview box", () => {
    render(<DeleteArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByText("INC-2024-0001")).toBeInTheDocument();
    expect(screen.getByText("Test Subject")).toBeInTheDocument();
    expect(screen.getByText("Test Sender")).toBeInTheDocument();
  });

  it("renders the confirmation input with tracking number as placeholder", () => {
    render(<DeleteArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    const input = screen.getByLabelText('Type "INC-2024-0001" to confirm');
    expect(input).toBeInTheDocument();
    expect(input).toHaveAttribute("placeholder", "INC-2024-0001");
  });

  it("shows 'Delete permanently' button when not confirming", () => {
    render(<DeleteArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    const submitBtn = screen.getByRole("button", { name: "Delete permanently" });
    expect(submitBtn).toBeInTheDocument();
    expect(submitBtn).toBeDisabled(); // Not confirmed yet
  });

  it("enables delete button when tracking number is typed correctly", () => {
    render(<DeleteArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    const input = screen.getByLabelText('Type "INC-2024-0001" to confirm') as HTMLInputElement;
    fireEvent.change(input, { target: { value: "INC-2024-0001" } });

    const submitBtn = screen.getByRole("button", { name: "Delete permanently" });
    expect(submitBtn).not.toBeDisabled();
  });

  it("keeps delete button disabled when tracking number is typed incorrectly", () => {
    render(<DeleteArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    const input = screen.getByLabelText('Type "INC-2024-0001" to confirm') as HTMLInputElement;
    fireEvent.change(input, { target: { value: "WRONG" } });

    const submitBtn = screen.getByRole("button", { name: "Delete permanently" });
    expect(submitBtn).toBeDisabled();
  });

  it("calls handleDelete when submit is clicked and confirmed", () => {
    const mockHandleDelete = vi.fn();
    wireModal({ isConfirmed: true, handleDelete: mockHandleDelete });

    render(<DeleteArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Delete permanently" }));
    expect(mockHandleDelete).toHaveBeenCalledTimes(1);
  });

  it("does not call handleDelete when not confirmed", () => {
    const mockHandleDelete = vi.fn();
    wireModal({ handleDelete: mockHandleDelete });

    render(<DeleteArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Delete permanently" }));
    expect(mockHandleDelete).not.toHaveBeenCalled();
  });

  it("shows 'Deleting…' and disables buttons while deleting", () => {
    wireModal({ isDeleting: true, isConfirmed: true });

    render(<DeleteArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByRole("button", { name: "Deleting…" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Deleting…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  });

  it("closes modal when Cancel is clicked", () => {
    render(<DeleteArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes modal when X button is clicked", () => {
    render(<DeleteArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    fireEvent.click(screen.getByLabelText("Close modal"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("disables close buttons while deleting", () => {
    wireModal({ isDeleting: true });

    render(<DeleteArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(screen.getByLabelText("Close modal")).toBeDisabled();
  });

  it("is an alertdialog", () => {
    render(<DeleteArchivedIncomingDocumentModal document={TEST_DOC} onClose={onClose} />);

    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });
});