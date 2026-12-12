import { useCallback, useState } from "react";

type Cursor = string | undefined;

interface CursorState {
  key: string;
  stack: Cursor[];
}

const FIRST_PAGE: Cursor[] = [undefined];

/**
 * Page-style navigation on top of a forward-only cursor API.
 *
 * The server only returns `nextCursor`, so we remember every cursor we've
 * visited in a stack. "Previous" pops it, "Next" pushes the new cursor.
 *
 * `resetKey` should change whenever the dataset changes (filters, page size).
 * When it does, we fall back to page 1 automatically, with no effects and no
 * extra request with stale filters.
 */
export function useCursorPagination(resetKey: string) {
  const [state, setState] = useState<CursorState>({
    key: resetKey,
    stack: FIRST_PAGE,
  });

  const stack = state.key === resetKey ? state.stack : FIRST_PAGE;

  const pageIndex = stack.length - 1;
  const cursor = stack[pageIndex];
  const hasPrevious = pageIndex > 0;

  const goNext = useCallback(
    (nextCursor: string | null | undefined) => {
      if (!nextCursor) return;
      setState((prev) => {
        const base = prev.key === resetKey ? prev.stack : FIRST_PAGE;
        return { key: resetKey, stack: [...base, nextCursor] };
      });
    },
    [resetKey],
  );

  const goPrevious = useCallback(() => {
    setState((prev) => {
      const base = prev.key === resetKey ? prev.stack : FIRST_PAGE;
      if (base.length <= 1) return prev;
      return { key: resetKey, stack: base.slice(0, -1) };
    });
  }, [resetKey]);

  const goFirst = useCallback(() => {
    setState({ key: resetKey, stack: FIRST_PAGE });
  }, [resetKey]);

  return { cursor, pageIndex, hasPrevious, goNext, goPrevious, goFirst };
}
