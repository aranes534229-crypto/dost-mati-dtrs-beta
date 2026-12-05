/**
 * Unit tests for `mapIncomingDocumentsResponse` utility.
 *
 * WHY THIS FILE EXISTS
 *   The mapper converts raw API responses (`IncomingDocumentResponse[]`) into
 *   view-model rows (`IncomingDocumentRow[]`) that the UI components consume.
 *   This is a pure function — testing it in isolation guarantees the data
 *   transformation is correct without involving React, hooks, or the network layer.
 *
 * WHAT THIS FILE COVERS
 *   1. Happy-path: all fields present → mapped correctly with formatted dates.
 *   2. Missing optional fields (`code`, `uploader_name`, `date_received`) → fallback
 *      values ("—") are used.
 *   3. Date formatting: `date_received` uses `formatDate`, `created_at` uses
 *      `formatDateTime`.
 *   4. Empty input array → empty output array.
 */

import { describe, expect, it } from "vitest";

import { mapIncomingDocumentsResponse } from "../utils/MapIncomingDocuments";
import type { IncomingDocumentResponse } from "../types/incoming-document.type";
import type { IncomingDocumentRow } from "../types/incoming-document-row.type";

describe("mapIncomingDocumentsResponse", () => {
  const BASE_RESPONSE: IncomingDocumentResponse = {
    id: "doc-1",
    document_file_id: "file-1",
    file_name: "test.pdf",
    object_key: "obj-1",
    code: "TRK-2025-001",
    tracking_sequence: 1,
    subject: "Test Subject",
    document_from: "External Agency",
    recipient: "Division A",
    date_received: "2025-01-15",
    status: "pending",
    summary: "Test summary",
    updated_at: "2025-01-15T10:00:00Z",
    created_at: "2025-01-15T09:00:00Z",
    uploader_id: "user-1",
    uploader_name: "John Doe",
  };

  it("maps all fields correctly with formatted dates", () => {
    const result = mapIncomingDocumentsResponse([BASE_RESPONSE]);

    expect(result).toHaveLength(1);
    const row: IncomingDocumentRow = result[0];

    expect(row.id).toBe("doc-1");
    expect(row.trackingNo).toBe("TRK-2025-001");
    expect(row.subject).toBe("Test Subject");
    expect(row.documentFrom).toBe("External Agency");
    expect(row.recipient).toBe("Division A");
    // Date formatting uses the real implementation - verify it produces a formatted string
    expect(row.dateReceived).toMatch(/^[A-Za-z]{3} \d{1,2}, \d{4}$/); // e.g. "Jan 15, 2025"
    expect(row.dateUploaded).toMatch(/^[A-Za-z]{3} \d{1,2}, \d{4}, \d{1,2}:\d{2} [AP]M$/); // e.g. "Jan 15, 2025, 5:00 PM"
    expect(row.status).toBe("pending");
    expect(row.summary).toBe("Test summary");
    expect(row.uploaderName).toBe("John Doe");
    expect(row.fileName).toBe("test.pdf");
  });

  it("uses fallback '—' when code is null", () => {
    const response = { ...BASE_RESPONSE, code: null };
    const result = mapIncomingDocumentsResponse([response]);

    expect(result[0].trackingNo).toBe("—");
  });

  it("uses fallback '—' when uploader_name is null", () => {
    const response = { ...BASE_RESPONSE, uploader_name: null };
    const result = mapIncomingDocumentsResponse([response]);

    expect(result[0].uploaderName).toBe("—");
  });

  it("uses fallback '—' when date_received is missing", () => {
    const response = { ...BASE_RESPONSE, date_received: "" };
    const result = mapIncomingDocumentsResponse([response]);

    expect(result[0].dateReceived).toBe("—");
  });

  it("maps multiple items", () => {
    const response1 = { ...BASE_RESPONSE, id: "doc-1", code: "TRK-001", subject: "First" };
    const response2 = { ...BASE_RESPONSE, id: "doc-2", code: "TRK-002", subject: "Second" };

    const result = mapIncomingDocumentsResponse([response1, response2]);

    expect(result).toHaveLength(2);
    expect(result[0].trackingNo).toBe("TRK-001");
    expect(result[0].subject).toBe("First");
    expect(result[1].trackingNo).toBe("TRK-002");
    expect(result[1].subject).toBe("Second");
  });

  it("returns empty array for empty input", () => {
    const result = mapIncomingDocumentsResponse([]);
    expect(result).toEqual([]);
  });

  it("handles tracking_sequence as string", () => {
    const response = { ...BASE_RESPONSE, tracking_sequence: "123" };
    const result = mapIncomingDocumentsResponse([response]);
    // tracking_sequence is not in the output row, so just verify it doesn't crash
    expect(result).toHaveLength(1);
  });
});