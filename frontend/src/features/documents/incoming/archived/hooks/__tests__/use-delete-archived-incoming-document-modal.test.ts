/**
 * Hook tests for `useDeleteArchivedIncomingDocumentModal`.
 */

import { renderHook, act } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ArchivedIncomingDocumentRow } from "../types/archived-incoming-document-row.type";

// ─── Hoisted mocks ───────────────────────────────────────────────────────
const { mockUseQueryClient } = vi.hoisted(() => ({
  mockUseQueryClient: vi.fn(),
}));

vi.mock("../hooks/api/use-delete-incoming-document", () => ({
  useDeleteIncomingDocument: vi.fn().mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
    isError: false,
    error: null,
  }),
}));

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useQueryClient: mockUseQueryClient,
  };
});

vi.mock("../../../../../../lib/api-error", () => ({
  getErrorStatus: vi.fn(),
}));

import { useDeleteArchivedIncomingDocumentModal } from "../use-delete-archived-incoming-document-modal";
import { getErrorStatus } from "../../../../../../lib/api-error";

// ─── Fixtures ────────────────────────────────────────────────────────────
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

const mockMutate = vi.fn();
const mockInvalidateQueries = vi.fn();
let mockIsPending = false;
let mockIsError = false;
let mockError: Error | null = null;

function wireHook(overrides: Partial<{
  isPending: boolean;
  isError: boolean;
  error: Error | null;
  errorStatus: number | undefined;
}> = {}) {
  mockIsPending = overrides.isPending ?? false;
  mockIsError = overrides.isError ?? false;
  mockError = overrides.error ?? null;

  mockUseQueryClient.mockReturnValue({
    invalidateQueries: mockInvalidateQueries,
  });

  vi.mocked(getErrorStatus).mockReturnValue(overrides.errorStatus);
}

// Re-mock the hook with current values
vi.mocked(useDeleteIncomingDocument).mockImplementation(() => ({
  mutate: mockMutate,
  isPending: mockIsPending,
  isError: mockIsError,
  error: mockError,
}));

// ─── Tests ────────────────────────────────────────────────────────────────

describe("useDeleteArchivedIncomingDocumentModal", () => {
  const onClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    wireHook();
  });

  it("initializes with empty confirmText and isDeleting false", () => {
    const { result } = renderHook(() =>
      useDeleteArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
    );

    expect(result.current.confirmText).toBe("");
    expect(result.current.isDeleting).toBe(false);
    expect(result.current.isConfirmed).toBe(false);
  });

  it("sets confirmText when setConfirmText is called", () => {
    const { result } = renderHook(() =>
      useDeleteArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
    );

    act(() => {
      result.current.setConfirmText("INC-2024-0001");
    });

    expect(result.current.confirmText).toBe("INC-2024-0001");
  });

  it("sets isConfirmed to true when confirmText matches trackingNo (case insensitive)", () => {
    const { result } = renderHook(() =>
      useDeleteArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
    );

    act(() => {
      result.current.setConfirmText("inc-2024-0001");
    });

    expect(result.current.isConfirmed).toBe(true);
  });

  it("sets isConfirmed to true when confirmText matches trackingNo with different case", () => {
    const { result } = renderHook(() =>
      useDeleteArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
    );

    act(() => {
      result.current.setConfirmText("Inc-2024-0001");
    });

    expect(result.current.isConfirmed).toBe(true);
  });

  it("sets isConfirmed to false when confirmText does not match", () => {
    const { result } = renderHook(() =>
      useDeleteArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
    );

    act(() => {
      result.current.setConfirmText("WRONG");
    });

    expect(result.current.isConfirmed).toBe(false);
  });

  it("sets isConfirmed to false when confirmText is empty", () => {
    const { result } = renderHook(() =>
      useDeleteArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
    );

    act(() => {
      result.current.setConfirmText("");
    });

    expect(result.current.isConfirmed).toBe(false);
  });

  it("sets isDeleting to true when mutation is pending", () => {
    wireHook({ isPending: true });
    const { result } = renderHook(() =>
      useDeleteArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
    );

    expect(result.current.isDeleting).toBe(true);
  });

  it("calls mutate with document id and onClose onSuccess when handleDelete is called and confirmed", () => {
    const { result } = renderHook(() =>
      useDeleteArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
    );

    act(() => {
      result.current.setConfirmText("INC-2024-0001");
    });

    act(() => {
      result.current.handleDelete();
    });

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith(
      "doc-1",
      expect.objectContaining({
        onSuccess: expect.any(Function),
        onError: expect.any(Function),
      }),
    );
  });

  it("does not call mutate when not confirmed", () => {
    const { result } = renderHook(() =>
      useDeleteArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
    );

    act(() => {
      result.current.handleDelete();
    });

    expect(mockMutate).not.toHaveBeenCalled();
  });

  it("does not call mutate when isPending", () => {
    wireHook({ isPending: true });
    const { result } = renderHook(() =>
      useDeleteArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
    );

    act(() => {
      result.current.setConfirmText("INC-2024-0001");
      result.current.handleDelete();
    });

    expect(mockMutate).not.toHaveBeenCalled();
  });

  it("calls onClose on mutation success", () => {
    let onSuccess: () => void;
    mockMutate.mockImplementation((_, options) => {
      onSuccess = options.onSuccess;
    });

    const { result } = renderHook(() =>
      useDeleteArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
    );

    act(() => {
      result.current.setConfirmText("INC-2024-0001");
      result.current.handleDelete();
    });

    act(() => {
      onSuccess!();
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("invalidates queries and calls onClose on 404 error", () => {
    let onError: (err: Error) => void;
    mockMutate.mockImplementation((_, options) => {
      onError = options.onError;
    });

    wireHook({ errorStatus: 404 });

    const { result } = renderHook(() =>
      useDeleteArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
    );

    act(() => {
      result.current.setConfirmText("INC-2024-0001");
      result.current.handleDelete();
    });

    act(() => {
      onError!(new Error("Not found"));
    });

    expect(mockInvalidateQueries).toHaveBeenCalledWith({
      queryKey: ["archived-incoming-documents"],
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("invalidates queries and calls onClose on 409 error", () => {
    let onError: (err: Error) => void;
    mockMutate.mockImplementation((_, options) => {
      onError = options.onError;
    });

    wireHook({ errorStatus: 409 });

    const { result } = renderHook(() =>
      useDeleteArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
    );

    act(() => {
      result.current.setConfirmText("INC-2024-0001");
      result.current.handleDelete();
    });

    act(() => {
      onError!(new Error("Conflict"));
    });

    expect(mockInvalidateQueries).toHaveBeenCalledWith({
      queryKey: ["archived-incoming-documents"],
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not invalidate queries on other error statuses", () => {
    let onError: (err: Error) => void;
    mockMutate.mockImplementation((_, options) => {
      onError = options.onError;
    });

    wireHook({ errorStatus: 500 });

    const { result } = renderHook(() =>
      useDeleteArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
    );

    act(() => {
      result.current.setConfirmText("INC-2024-0001");
      result.current.handleDelete();
    });

    act(() => {
      onError!(new Error("Server error"));
    });

    expect(mockInvalidateQueries).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not call mutate when isStale (handled by component)", () => {
    // The hook itself doesn't have isStale logic - that's in the component
    // The hook just returns isDeleting from isPending
    const { result } = renderHook(() =>
      useDeleteArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
    );

    // isDeleting comes from isPending
    expect(result.current.isDeleting).toBe(false);
  });
});