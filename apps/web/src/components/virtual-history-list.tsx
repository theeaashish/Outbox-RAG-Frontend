"use client";

import {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import type { EvictedRow } from "@/lib/cursor-pages";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  useReverseInfiniteScroll,
  type ReversePagination,
} from "@/hooks/use-reverse-infinite-scroll";

export interface HistoryListHandle {
  scrollToBottom: () => void;
}

interface HistoryListProps<T> {
  older: readonly (T | EvictedRow)[];
  recent: readonly T[];
  renderItem: (item: T) => ReactNode;
  pagination?: ReversePagination;
  label: string;
  className?: string;
  contentWrapperClassName?: string;
  contentClassName?: string;
  footer?: ReactNode;
  listRef?: Ref<HistoryListHandle>;
  onAtBottomChange?: (atBottom: boolean) => void;
  estimatedHeight?: number;
  gap?: number;
  paddingStart?: number;
  paddingEnd?: number;
  overscan?: number;
}

// Streaming replaces recent item objects on every token. Keep getItemKey
// stable until the IDs change so the virtualizer can reuse the older layout.
function useRecentIds(items: readonly { id: string }[]) {
  const [ids, setIds] = useState(() => items.map((item) => item.id));
  if (
    ids.length === items.length &&
    items.every((item, i) => item.id === ids[i])
  )
    return ids;
  const next = items.map((item) => item.id);
  setIds(next);
  return next;
}

const bottomThreshold = 80;

export function VirtualHistoryList<T extends { id: string }>({
  older,
  recent,
  renderItem,
  pagination,
  label,
  className,
  contentWrapperClassName,
  contentClassName,
  footer,
  listRef,
  onAtBottomChange,
  estimatedHeight = 120,
  gap = 0,
  paddingStart = 0,
  paddingEnd = 0,
  overscan = 4,
}: HistoryListProps<T>) {
  "use no memo";
  // The virtualizer is a mutable external store. Its visible range must be
  // read on each render, even when the instance identity stays the same.
  const viewport = useRef<HTMLDivElement>(null);
  const ids = useRecentIds(recent);
  const getItemKey = useCallback(
    (index: number) =>
      index < older.length ? older[index]!.id : ids[index - older.length]!,
    [older, ids]
  );
  const count = older.length + recent.length;
  const list = useVirtualizer<HTMLDivElement, HTMLDivElement, string>({
    count,
    getScrollElement: () => viewport.current,
    getItemKey,
    estimateSize: () => estimatedHeight,
    gap,
    overscan,
    paddingStart,
    paddingEnd,
    anchorTo: "end",
    followOnAppend: true,
    scrollEndThreshold: bottomThreshold,
    directDomUpdates: true,
    directDomUpdatesMode: "position",
  });

  const rows = list.getVirtualItems();
  // Request the visible gap first, then prefetch evicted rows in overscan.
  let missing: EvictedRow | undefined;
  for (const row of rows) {
    const item = older[row.index];
    if (item && "evictedCursor" in item) {
      missing ??= item;
      if (
        list.range &&
        row.index >= list.range.startIndex &&
        row.index <= list.range.endIndex
      ) {
        missing = item;
        break;
      }
    }
  }
  useReverseInfiniteScroll(viewport, pagination, rows, missing?.evictedCursor);
  useImperativeHandle(
    listRef,
    () => ({
      scrollToBottom() {
        const reduced = window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches;
        list.scrollToEnd({ behavior: reduced ? "auto" : "smooth" });
      },
    }),
    [list]
  );

  useLayoutEffect(() => {
    list.scrollToEnd();
  }, [list]);

  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    let pinned =
      el.scrollHeight - el.clientHeight - el.scrollTop <= bottomThreshold;
    const syncBottom = () => {
      // Read the actual offset. The virtualizer may still have the previous
      // scroll event's offset when the browser delivers this event.
      const atEnd =
        el.scrollHeight - el.clientHeight - el.scrollTop <= bottomThreshold;
      if (atEnd !== pinned) {
        pinned = atEnd;
        onAtBottomChange?.(atEnd);
      }
    };
    // Composer growth and the mobile keyboard can shrink the viewport
    // without changing any row's measured height.
    let height = el.clientHeight;
    const observer = new ResizeObserver(() => {
      if (el.clientHeight === height) return;
      height = el.clientHeight;
      if (pinned) list.scrollToEnd();
      else syncBottom();
    });
    observer.observe(el);
    el.addEventListener("scroll", syncBottom, { passive: true });
    return () => {
      el.removeEventListener("scroll", syncBottom);
      observer.disconnect();
    };
  }, [list, onAtBottomChange]);

  return (
    <div
      ref={viewport}
      tabIndex={0}
      role="region"
      aria-label={label}
      className={className}
      style={{ overflowY: "auto", overflowAnchor: "none" }}
    >
      <div className={contentWrapperClassName}>
        <div
          ref={list.containerRef}
          role="list"
          className={contentClassName}
          style={{ position: "relative" }}
        >
          {rows.map(({ index, key, size }) => {
            const item =
              index < older.length
                ? older[index]!
                : recent[index - older.length]!;
            const evicted = "evictedCursor" in item;
            return (
              <div
                key={key}
                data-index={index}
                ref={list.measureElement}
                role="listitem"
                aria-posinset={index + 1}
                aria-setsize={count}
                // Hold the measured height while the page is in flight.
                style={{
                  position: "absolute",
                  width: "100%",
                  height: evicted ? size : undefined,
                }}
              >
                {!evicted ? (
                  renderItem(item)
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-zinc-500">
                    {missing === item &&
                    pagination?.failedCursor === item.evictedCursor ? (
                      <button type="button" onClick={pagination?.retry}>
                        Retry loading messages
                      </button>
                    ) : (
                      <span
                        aria-label="Loading message"
                        className="h-3 w-2/3 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800"
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {footer}
    </div>
  );
}
