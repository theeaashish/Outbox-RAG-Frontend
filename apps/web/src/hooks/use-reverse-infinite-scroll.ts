"use client";

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { observeHistoryScroll } from "./history-scroll";

export interface ReversePagination {
  loadingOlder: boolean;
  loadOlder?: () => Promise<void>;
  restoring?: boolean;
  onRangeChange?: (ids: string[], missing?: string) => void;
  failedCursor?: string | null;
  retry?: () => void;
}

/** Listen for upward input. The list owns anchoring as its rows change. */
export function useReverseInfiniteScroll(
  viewport: RefObject<HTMLElement | null>,
  pagination: ReversePagination | undefined,
  rows: readonly { key: string }[],
  missing?: string,
  threshold?: number
) {
  const latest = useRef(pagination);
  const enabled = Boolean(pagination?.loadOlder);
  useLayoutEffect(() => {
    latest.current = pagination;
  }, [pagination]);

  // Recheck the latest range when a request finishes, including when a user
  // jumps past a pending page or two evicted pages share the viewport.
  useLayoutEffect(() => {
    latest.current?.onRangeChange?.(
      rows.map((row) => row.key),
      missing
    );
  }, [
    rows,
    missing,
    pagination?.loadingOlder,
    pagination?.restoring,
    pagination?.failedCursor,
  ]);

  useEffect(() => {
    const el = viewport.current;
    if (!el || !enabled) return;
    return observeHistoryScroll(
      el,
      () => {
        const page = latest.current;
        if (page && !page.loadingOlder) void page.loadOlder?.();
      },
      threshold
    );
  }, [viewport, enabled, threshold]);
}
