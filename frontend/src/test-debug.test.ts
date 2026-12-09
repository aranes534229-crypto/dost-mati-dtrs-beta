import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useInfiniteQuery } from "@tanstack/react-query";

const { mockUseInfiniteQuery } = vi.hoisted(() => ({
  mockUseInfiniteQuery: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useInfiniteQuery: mockUseInfiniteQuery,
}));

function useTestHook() {
  const result = useInfiniteQuery({
    queryKey: ["test"],
    queryFn: async () => ({ data: [1, 2, 3] }),
  });
  return result;
}

function wireInfiniteQuery() {
  const returnValue = {
    data: { pages: [{ data: [1, 2, 3] }], pageParams: [undefined] },
    isLoading: false,
    isError: false,
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
  };
  mockUseInfiniteQuery.mockReturnValue(returnValue);
}

describe("test", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    wireInfiniteQuery();
  });

  it("works", () => {
    const { result } = renderHook(() => useTestHook());
    console.log("result:", result);
    console.log("result.current:", result.current);
    expect(result.current).toBeDefined();
  });
});
