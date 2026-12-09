/**
 * Hook tests for `useRestoreArchivedIncomingDocumentModal`.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, act } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ArchivedIncomingDocumentRow } from "../types/archived-incoming-document-row.type";

// Mock QueryClientProvider to provide a QueryClient
const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

// ─── Hoisted mocks ───────────────────────────────────────────────────────
const { mockUseQueryClient, mockUseMutation } = vi.hoisted(() => ({
  mockUseQueryClient: vi.fn(),
  mockUseMutation: vi.fn(),
}));

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useQueryClient: mockUseQueryClient,
    useMutation: mockUseMutation,
  };
});

vi.mock("../../../../../../lib/api-error", () => ({
  getApiErrorMessage: vi.fn(),
  getErrorStatus: vi.fn(),
  isNetworkError: vi.fn(),
}));

import { useRestoreArchivedIncomingDocumentModal } from "../use-restore-archived-incoming-document-modal";
import { getApiErrorMessage, getErrorStatus, isNetworkError } from "../../../../../../lib/api-error";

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
  isNetworkError: boolean;
  apiErrorMessage: string;
}> = {}) {
  mockIsPending = overrides.isPending ?? false;
  mockIsError = overrides.isError ?? false;
  mockError = overrides.error ?? null;

  mockUseMutation.mockReturnValue({
    mutate: mockMutate,
    isPending: mockIsPending,
    isError: mockIsError,
    error: mockError,
  });

  mockUseQueryClient.mockReturnValue({
    invalidateQueries: mockInvalidateQueries,
  });

  vi.mocked(getErrorStatus).mockReturnValue(overrides.errorStatus);
  vi.mocked(isNetworkError).mockReturnValue(overrides.isNetworkError ?? false);
  vi.mocked(getApiErrorMessage).mockReturnValue(overrides.apiErrorMessage ?? "API error message");
}

// ─── Tests ────────────────────────────────────────────────────────────────

describe("useRestoreArchivedIncomingDocumentModal", () => {
  const wrapper = createWrapper();
  const onClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    wireHook();
  });

  it("initializes with isRestoring false, no error, not stale", () => {
    const { result } = renderHook(
      () => useRestoreArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
      { wrapper }
    );

    expect(result.current.errorMessage).toBeNull();
    expect(result.current.isStale).toBe(false);
  });

  it("sets isRestoring to true when mutation is pending", () => {
    wireHook({ isPending: true });
    const { result } = renderHook(
      () => useRestoreArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
      { wrapper }
    );

    expect(result.current.isRestoring).toBe(true);
  });

  it("sets errorMessage and isStale on 404 error", () => {
    wireHook({ isError: true, errorStatus: 404, apiErrorMessage: "Document not found" });
    const { result } = renderHook(
      () => useRestoreArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
      { wrapper }
    );

    expect(result.current.errorMessage).toBe("Document not found");
    expect(result.current.isStale).toBe(true);
  });

  it("sets errorMessage and isStale on 409 error", () => {
    wireHook({ isError: true, errorStatus: 409, apiErrorMessage: "Document no longer archived" });
    const { result } = renderHook(
      () => useRestoreArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
      { wrapper }
    );

    expect(result.current.errorMessage).toBe("Document no longer archived");
    expect(result.current.isStale).toBe(true);
  });

  it("sets network error message when isNetworkError is true", () => {
    wireHook({ isError: true, isNetworkError: true, errorStatus: undefined });
    const { result } = renderHook(
      () => useRestoreArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
      { wrapper }
    );

    expect(result.current.errorMessage).toBe("Unable to reach the server. Check your connection and try again.");
    expect(result.current.isStale).toBe(false);
  });

  it("sets fallback error message when no network error and no status", () => {
    wireHook({ isError: true, errorStatus: 500, apiErrorMessage: "Server error" });
    const { result } = renderHook(
      () => useRestoreArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
      { wrapper }
    );

    expect(result.current.errorMessage).toBe("Server error");
    expect(result.current.isStale).toBe(false);
  });

  it("calls mutate with document id on handleRestore when not pending and not stale", () => {
    const { result } = renderHook(
      () => useRestoreArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
      { wrapper }
    );

    act(() => {
      result.current.handleRestore();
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

  it("does not call mutate when isPending", () => {
    wireHook({ isPending: true });
    const { result } = renderHook(
      () => useRestoreArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
      { wrapper }
    );

    act(() => {
      result.current.handleRestore();
    });

    expect(mockMutate).not.toHaveBeenCalled();
  });

  it("does not call mutate when isStale", () => {
    wireHook({ isError: true, errorStatus: 404 });
    const { result } = renderHook(
      () => useRestoreArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
      { wrapper }
    );

    act(() => {
      result.current.handleRestore();
    });

    expect(mockMutate).not.toHaveBeenCalled();
  });

  it("calls onClose on mutation success", () => {
    const onCloseSpy = vi.fn();

    const { result } = renderHook(
      () => useRestoreArchivedIncomingDocumentModal({ document: TEST_DOC, onClose: onCloseSpy }),
      { wrapper }
    );

    act(() => {
      result.current.handleRestore();
    });

    // Get the onSuccess callback from the mock
    const callArgs = mockMutate.mock.calls[0];
    const options = callArgs[1] as { onSuccess: () => void };
    if (options.onSuccess) {
      act(() => {
        options.onSuccess();
      });
    }

    expect(onCloseSpy).toHaveBeenCalledTimes(1);
  });

  it("invalidates queries on 404 error in onError", () => {
    const onCloseSpy = vi.fn();

    const { result } = renderHook(
      () => useRestoreArchivedIncomingDocumentModal({ document: TEST_DOC, onClose: onCloseSpy }),
      { wrapper }
    );

    wireHook({ errorStatus: 404 });

    act(() => {
      result.current.handleRestore();
    });

    // Get the onError callback from the mock
    const callArgs = mockMutate.mock.calls[0];
    const options = callArgs[1] as { onError: (err: Error) => void };
    if (options.onError) {
      act(() => {
        options.onError(new Error("Not found"));
      });
    }

    expect(mockInvalidateQueries).toHaveBeenCalledWith({
      queryKey: ["archived-incoming-documents"],
    });
  });

  it("invalidates queries on 409 error in onError", () => {
    const onCloseSpy = vi.fn();

    const { result } = renderHook(
      () => useRestoreArchivedIncomingDocumentModal({ document: TEST_DOC, onClose: onCloseSpy }),
      { wrapper }
    );

    wireHook({ errorStatus: 409 });

    act(() => {
      result.current.handleRestore();
    });

    // Get the onError callback from the mock
    const callArgs = mockMutate.mock.calls[0];
    const options = callArgs[1] as { onError: (err: Error) => void };
    if (options.onError) {
      act(() => {
        options.onError(new Error("Conflict"));
      });
    }

    expect(mockInvalidateQueries).toHaveBeenCalledWith({
      queryKey: ["archived-incoming-documents"],
    });
  });

  it("does not invalidate queries on other error statuses in onError", () => {
    const onCloseSpy = vi.fn();

    const { result } = renderHook(
      () => useRestoreArchivedIncomingDocumentModal({ document: TEST_DOC, onClose: onCloseSpy }),
      { wrapper }
    );

    wireHook({ errorStatus: 500 });

    act(() => {
      result.current.handleRestore();
    });

    // Get the onError callback from the mock
    const callArgs = mockMutate.mock.calls[0];
    const options = callArgs[1] as { onError: (err: Error) => void };
    if (options.onError) {
      act(() => {
        options.onError(new Error("Server error"));
      });
    }

    expect(mockInvalidateQueries).not.toHaveBeenCalled();
  });

  it("clears previous error when mutate is called again (retry)", () => {
    // First, set up an error state
    wireHook({ isError: true, errorStatus: 500, apiErrorMessage: "First error" });
    const { result, rerender } = renderHook(
      () => useRestoreArchivedIncomingDocumentModal({ document: TEST_DOC, onClose }),
      { wrapper }
    );

    expect(result.current.errorMessage).toBe("First error");

    // Now simulate a new mutate call (which clears error in react-query)
    wireHook({ isError: false, errorStatus: undefined });
    rerender();

    // The hook re-reads from the mutation hook, so error should be cleared
    expect(result.current.errorMessage).toBeNull();
  });
});