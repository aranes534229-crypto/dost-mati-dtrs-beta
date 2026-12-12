/**
 * Hook tests for `useArchivedIncomingDocuments`.
 */

import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FindArchivedIncomingDocumentsParams } from "../../types/archived-incoming-document.types";

// Mock the service
const { mockFindAll } = vi.hoisted(() => ({
  mockFindAll: vi.fn(),
}));

vi.mock("../../../../service/arhived-incoming-document.service", () => ({
  ArchivedIncomingDocumentService: {
    findAll: mockFindAll,
  },
}));

// Mock the module before importing the hook
vi.mock("@tanstack/react-query", () => ({
  useInfiniteQuery: vi.fn(),
}));

import { useInfiniteQuery } from "@tanstack/react-query";
import { useArchivedIncomingDocuments } from "../use-archived-incoming-documents";

const mockUseInfiniteQuery = vi.mocked(useInfiniteQuery);

// ─── Fixtures ────────────────────────────────────────────────────────────
const MOCK_RESPONSE_PAGE_1 = {
  data: [
    { id: "1", code: "INC-001", subject: "Doc 1" },
    { id: "2", code: "INC-002", subject: "Doc 2" },
  ],
  nextCursor: "cursor-123",
};

const MOCK_RESPONSE_PAGE_2 = {
  data: [{ id: "3", code: "INC-003", subject: "Doc 3" }],
  nextCursor: undefined,
};

function wireInfiniteQuery(
  overrides: Partial<{
    pages: (typeof MOCK_RESPONSE_PAGE_1)["data"][][];
    nextCursor: string | undefined;
    isLoading: boolean;
    isError: boolean;
    isFetchingNextPage: boolean;
  }> = {},
) {
  const pages = overrides.pages ?? [
    { data: MOCK_RESPONSE_PAGE_1.data, nextCursor: MOCK_RESPONSE_PAGE_1.nextCursor },
    { data: MOCK_RESPONSE_PAGE_2.data, nextCursor: MOCK_RESPONSE_PAGE_2.nextCursor },
  ];

  const returnValue = {
    data: {
      pages: pages.map((p) => ({ data: p.data, nextCursor: p.nextCursor })),
      pageParams: [undefined, "cursor-123"],
    },
    isLoading: overrides.isLoading ?? false,
    isError: overrides.isError ?? false,
    error: overrides.isError ? new Error("Query failed") : null,
    fetchNextPage: vi.fn(),
    hasNextPage:
      overrides.hasNextPage ?? MOCK_RESPONSE_PAGE_1.nextCursor !== undefined,
    isFetchingNextPage: overrides.isFetchingNextPage ?? false,
  };

  mockUseInfiniteQuery.mockReturnValue(returnValue);
}

// ─── Tests ────────────────────────────────────────────────────────────────

describe("useArchivedIncomingDocuments", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    wireInfiniteQuery();
  });

  it("calls useInfiniteQuery with correct query key including filters", () => {
    const filters: FindArchivedIncomingDocumentsParams = {
      search: "test",
      sort: "NEWEST_ARCHIVED",
    };

    renderHook(() => useArchivedIncomingDocuments(filters));

    expect(mockUseInfiniteQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: ["archived-incoming-documents", filters],
      }),
    );
  });

  it("passes filters and cursor to service findAll", async () => {
    const filters: FindArchivedIncomingDocumentsParams = {
      search: "test",
      sort: "NEWEST_ARCHIVED",
    };

    mockFindAll.mockResolvedValue(MOCK_RESPONSE_PAGE_1);

    renderHook(() => useArchivedIncomingDocuments(filters));

    // The queryFn should be called with pageParam
    const queryFn = mockUseInfiniteQuery.mock.calls[0][0].queryFn;
    await act(async () => {
      await queryFn({ pageParam: "cursor-456" });
    });

    expect(mockFindAll).toHaveBeenCalledWith({
      search: "test",
      sort: "NEWEST_ARCHIVED",
      cursor: "cursor-456",
    });
  });

  it("returns data from query", () => {
    const returnValue = {
      data: {
        pages: [{ data: [1, 2] }, { data: [3] }],
        pageParams: [undefined, "cursor-123"],
      },
      isLoading: false,
      isError: false,
      error: null,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    };

    mockUseInfiniteQuery.mockReturnValue(returnValue);

    const { result } = renderHook(() =>
      useArchivedIncomingDocuments({ search: "", sort: "NEWEST_ARCHIVED" }),
    );

    expect(result.current.data).toBeDefined();
    expect(result.current.data?.pages).toHaveLength(2);
    expect(result.current.data?.pages[0].data).toHaveLength(2);
    expect(result.current.data?.pages[1].data).toHaveLength(1);
  });

  it("returns isLoading from query", () => {
    wireInfiniteQuery({ isLoading: true });
    const { result } = renderHook(() =>
      useArchivedIncomingDocuments({ search: "", sort: "NEWEST_ARCHIVED" }),
    );

    expect(result.current.isLoading).toBe(true);
  });

  it("returns isError from query", () => {
    wireInfiniteQuery({ isError: true });
    const { result } = renderHook(() =>
      useArchivedIncomingDocuments({ search: "", sort: "NEWEST_ARCHIVED" }),
    );

    expect(result.current.isError).toBe(true);
  });

  it("returns fetchNextPage from query", () => {
    const { result } = renderHook(() =>
      useArchivedIncomingDocuments({ search: "", sort: "NEWEST_ARCHIVED" }),
    );

    expect(typeof result.current.fetchNextPage).toBe("function");
  });

  it("returns hasNextPage from query", () => {
    const { result } = renderHook(() =>
      useArchivedIncomingDocuments({ search: "", sort: "NEWEST_ARCHIVED" }),
    );

    expect(result.current.hasNextPage).toBe(true);
  });

  it("returns isFetchingNextPage from query", () => {
    const { result } = renderHook(() =>
      useArchivedIncomingDocuments({ search: "", sort: "NEWEST_ARCHIVED" }),
    );

    expect(result.current.isFetchingNextPage).toBe(false);
  });

  it("uses initialPageParam as undefined", () => {
    renderHook(() =>
      useArchivedIncomingDocuments({ search: "", sort: "NEWEST_ARCHIVED" }),
    );

    const call = mockUseInfiniteQuery.mock.calls[0][0];
    expect(call.initialPageParam).toBeUndefined();
  });

  it("getNextPageParam returns nextCursor from last page", () => {
    renderHook(() =>
      useArchivedIncomingDocuments({ search: "", sort: "NEWEST_ARCHIVED" }),
    );

    const call = mockUseInfiniteQuery.mock.calls[0][0];
    const lastPage = { data: MOCK_RESPONSE_PAGE_2.data, nextCursor: undefined };
    expect(call.getNextPageParam(lastPage)).toBeUndefined();

    const lastPageWithCursor = {
      data: MOCK_RESPONSE_PAGE_1.data,
      nextCursor: "cursor-123",
    };
    expect(call.getNextPageParam(lastPageWithCursor)).toBe("cursor-123");
  });

  it("handles empty search filter correctly", async () => {
    const filters = { search: "", sort: "NEWEST_ARCHIVED" as const };

    renderHook(() => useArchivedIncomingDocuments(filters));

    const queryFn = mockUseInfiniteQuery.mock.calls[0][0].queryFn;
    await act(async () => {
      await queryFn({ pageParam: undefined });
    });

    expect(mockFindAll).toHaveBeenCalledWith({
      search: "",
      sort: "NEWEST_ARCHIVED",
      cursor: undefined,
    });
  });

  it("handles undefined search filter correctly", async () => {
    const filters = { search: undefined, sort: "NEWEST_ARCHIVED" as const };

    renderHook(() => useArchivedIncomingDocuments(filters));

    const queryFn = mockUseInfiniteQuery.mock.calls[0][0].queryFn;
    await act(async () => {
      await queryFn({ pageParam: undefined });
    });

    expect(mockFindAll).toHaveBeenCalledWith({
      search: undefined,
      sort: "NEWEST_ARCHIVED",
      cursor: undefined,
    });
  });
});
