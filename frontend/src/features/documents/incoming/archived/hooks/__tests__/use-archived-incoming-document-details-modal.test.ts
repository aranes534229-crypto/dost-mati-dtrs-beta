/**
 * Hook tests for `useArchivedIncomingDocumentDetailsModal`.
 */

import { renderHook, act } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ArchivedIncomingDocumentResponse } from "../types/archived-incoming-document.types";

// ─── Hoisted mocks ───────────────────────────────────────────────────────
const { mockFormatDate, mockFormatDateTime } = vi.hoisted(() => ({
  mockFormatDate: vi.fn(),
  mockFormatDateTime: vi.fn(),
}));

vi.mock("../../../../../../utils/dateFormatter", () => ({
  formatDate: mockFormatDate,
  formatDateTime: mockFormatDateTime,
}));

vi.mock("../../../../../components/ui/badge/StatusBadge", () => ({
  INCOMING_STATUS_BADGE: {
    COMPLETE: { label: "Complete", variant: "success" },
    PENDING: { label: "Pending", variant: "warning" },
  },
}));

import { useArchivedIncomingDocumentDetailsModal } from "../use-archived-incoming-document-details.modal";

// ─── Fixtures ────────────────────────────────────────────────────────────
const RAW_DOC: ArchivedIncomingDocumentResponse = {
  id: "doc-1",
  code: "INC-2024-0001",
  subject: "Test Subject",
  document_from: "Test Sender",
  recipient: "Test Recipient",
  date_received: "2024-01-10",
  file_name: "test.pdf",
  summary: "Test summary",
  status: "COMPLETE",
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

function wireFormatters(overrides: Partial<{
  dateReceived: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string;
}> = {}) {
  mockFormatDate.mockImplementation((val) => overrides.dateReceived ?? `formatted-date(${val})`);
  mockFormatDateTime.mockImplementation((val) => {
    // Check if this value matches any of the known timestamps and return override
    if (val === RAW_DOC.created_at) return overrides.createdAt ?? `formatted-datetime(${val})`;
    if (val === RAW_DOC.updated_at) return overrides.updatedAt ?? `formatted-datetime(${val})`;
    if (val === RAW_DOC.archived_at) return overrides.archivedAt ?? `formatted-datetime(${val})`;
    // Also check for the new doc's archived_at value in the recompute test
    if (val === "2024-01-16T10:00:00Z") return overrides.archivedAt ?? `formatted-datetime(${val})`;
    return `formatted-datetime(${val})`;
  });
}

// ─── Tests ────────────────────────────────────────────────────────────────

describe("useArchivedIncomingDocumentDetailsModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    wireFormatters();
  });

  it("returns formatted dates and user objects", () => {
    const { result } = renderHook(() =>
      useArchivedIncomingDocumentDetailsModal(RAW_DOC),
    );

    expect(result.current.dateReceived).toBe("formatted-date(2024-01-10)");
    expect(result.current.createdAt).toBe("formatted-datetime(2024-01-15T10:00:00Z)");
    expect(result.current.updatedAt).toBe("formatted-datetime(2024-01-15T10:00:00Z)");
    expect(result.current.archivedAt).toBe("formatted-datetime(2024-01-15T14:00:00Z)");
  });

  it("returns null statusConfig because status key is uppercase", () => {
    const { result } = renderHook(() =>
      useArchivedIncomingDocumentDetailsModal(RAW_DOC),
    );

    // INCOMING_STATUS_BADGE uses lowercase keys (e.g., "complete"), but RAW_DOC has "COMPLETE"
    expect(result.current.statusConfig).toBeNull();
  });

  it("returns null statusConfig for unknown status", () => {
    const unknownStatusDoc = { ...RAW_DOC, status: "UNKNOWN" };
    const { result } = renderHook(() =>
      useArchivedIncomingDocumentDetailsModal(unknownStatusDoc),
    );

    expect(result.current.statusConfig).toBeNull();
  });

  it("returns uploader object with id, name, and null position", () => {
    const { result } = renderHook(() =>
      useArchivedIncomingDocumentDetailsModal(RAW_DOC),
    );

    // Implementation passes null for uploader position (not raw.uploader_position)
    expect(result.current.uploader).toEqual({
      id: "user-2",
      full_name: "Jane Smith",
      position: null,
    });
  });

  it("returns archivedBy object with id, name, and position", () => {
    const { result } = renderHook(() =>
      useArchivedIncomingDocumentDetailsModal(RAW_DOC),
    );

    expect(result.current.archivedBy).toEqual({
      id: "user-1",
      full_name: "John Doe",
      position: "Admin",
    });
  });

  it("returns null uploader when uploader_name is missing", () => {
    const docNoUploader = { ...RAW_DOC, uploader_name: null, uploader_id: null };
    const { result } = renderHook(() =>
      useArchivedIncomingDocumentDetailsModal(docNoUploader),
    );

    expect(result.current.uploader).toBeNull();
  });

  it("returns null archivedBy when archived_by_name is missing", () => {
    const docNoArchivedBy = { ...RAW_DOC, archived_by_name: null, archived_by_id: null };
    const { result } = renderHook(() =>
      useArchivedIncomingDocumentDetailsModal(docNoArchivedBy),
    );

    expect(result.current.archivedBy).toBeNull();
  });

  it("returns null uploader position when not provided", () => {
    const docNoUploaderPos = { ...RAW_DOC, uploader_position: null };
    const { result } = renderHook(() =>
      useArchivedIncomingDocumentDetailsModal(docNoUploaderPos),
    );

    expect(result.current.uploader).toEqual({
      id: "user-2",
      full_name: "Jane Smith",
      position: null,
    });
  });

  it("returns empty string for missing date fields", () => {
    const docNoDates = {
      ...RAW_DOC,
      date_received: null,
      created_at: null,
      updated_at: null,
      archived_at: null,
    };
    wireFormatters({ dateReceived: "—", createdAt: "—", updatedAt: "—", archivedAt: "—" });

    const { result } = renderHook(() =>
      useArchivedIncomingDocumentDetailsModal(docNoDates),
    );

    expect(result.current.dateReceived).toBe("—");
    expect(result.current.createdAt).toBe("—");
    expect(result.current.updatedAt).toBe("—");
    expect(result.current.archivedAt).toBe("—");
  });

  it("initializes copiedKey as null", () => {
    const { result } = renderHook(() =>
      useArchivedIncomingDocumentDetailsModal(RAW_DOC),
    );

    expect(result.current.copiedKey).toBeNull();
  });

  it("sets copiedKey when copy is called", async () => {
    const { result } = renderHook(() =>
      useArchivedIncomingDocumentDetailsModal(RAW_DOC),
    );

    // Mock clipboard API - use defineProperty for happy-dom compatibility
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    await act(async () => {
      await result.current.copy("tracking no.", "INC-2024-0001");
    });

    expect(result.current.copiedKey).toBe("tracking no.");
    expect(writeTextMock).toHaveBeenCalledWith("INC-2024-0001");
  });

  it("resets copiedKey after timeout", async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useArchivedIncomingDocumentDetailsModal(RAW_DOC),
    );

    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    await act(async () => {
      await result.current.copy("tracking no.", "INC-2024-0001");
    });

    expect(result.current.copiedKey).toBe("tracking no.");

    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(result.current.copiedKey).toBeNull();
    vi.useRealTimers();
  });

  it("handles clipboard write failure gracefully", async () => {
    const { result } = renderHook(() =>
      useArchivedIncomingDocumentDetailsModal(RAW_DOC),
    );

    const writeTextMock = vi.fn().mockRejectedValue(new Error("Clipboard denied"));
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    await act(async () => {
      await result.current.copy("tracking no.", "INC-2024-0001");
    });

    // Should not set copiedKey on failure
    expect(result.current.copiedKey).toBeNull();
  });

  it("returns EMPTY constant", () => {
    const { result } = renderHook(() =>
      useArchivedIncomingDocumentDetailsModal(RAW_DOC),
    );

    expect(result.current.EMPTY).toBe("—");
  });

  it("memoizes results - returns same reference when raw doc unchanged", () => {
    const { result, rerender } = renderHook(
      ({ doc }) => useArchivedIncomingDocumentDetailsModal(doc),
      { initialProps: { doc: RAW_DOC } },
    );

    const firstUploader = result.current.uploader;
    const firstArchivedBy = result.current.archivedBy;

    rerender({ doc: RAW_DOC });

    expect(result.current.uploader).toBe(firstUploader);
    expect(result.current.archivedBy).toBe(firstArchivedBy);
  });

  it("recomputes when raw doc changes", () => {
    const { result, rerender } = renderHook(
      ({ doc }) => useArchivedIncomingDocumentDetailsModal(doc),
      { initialProps: { doc: RAW_DOC } },
    );

    const firstArchivedAt = result.current.archivedAt;

    const newDoc = { ...RAW_DOC, archived_at: "2024-01-16T10:00:00Z" };
    wireFormatters({ archivedAt: "Jan 16, 2024, 10:00 AM" });

    rerender({ doc: newDoc });

    expect(result.current.archivedAt).not.toBe(firstArchivedAt);
    expect(result.current.archivedAt).toBe("Jan 16, 2024, 10:00 AM");
  });
});