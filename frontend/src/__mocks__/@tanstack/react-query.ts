import { vi } from "vitest";

export const useInfiniteQuery = vi.fn();

export const QueryClient = vi.fn(() => ({
  getQueryData: vi.fn(),
  setQueryData: vi.fn(),
  invalidateQueries: vi.fn(),
}));

export const useQuery = vi.fn();
export const useMutation = vi.fn();
export const useQueryClient = vi.fn(() => ({
  getQueryData: vi.fn(),
  setQueryData: vi.fn(),
  invalidateQueries: vi.fn(),
}));

export const queryOptions = vi.fn();
