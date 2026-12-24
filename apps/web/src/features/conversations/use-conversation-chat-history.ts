"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { limitPages } from "@/lib/cursor-pages";
import {
  applyHistoryPage,
  fetchHistoryPage,
  HISTORY_PAGE_BUDGET,
  refreshHistory,
  type ChatHistory,
} from "./history";
import { conversationKeys } from "./keys";

export function useConversationChatHistory(conversationId: string) {
  const client = useQueryClient();
  const queryKey = useMemo(
    () => conversationKeys.chatHistory(conversationId),
    [conversationId]
  );
  const pending = useRef<{
    controller: AbortController;
    restoreIds?: string[];
  } | null>(null);
  const visible = useRef<ReadonlySet<string>>(new Set());
  const [loading, setLoading] = useState<"older" | "restore" | null>(null);
  const [failedCursor, setFailedCursor] = useState<string | null>(null);
  useEffect(() => () => pending.current?.controller.abort(), [conversationId]);

  const currentHistory = useCallback(
    () => client.getQueryData<ChatHistory>(queryKey),
    [client, queryKey]
  );
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const page = await fetchHistoryPage(conversationId, signal);
      return refreshHistory(page, currentHistory(), visible.current);
    },
    // Release all scrolled pages on exit. Reopening fetches one fresh page.
    gcTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const pages = query.data?.pages;
  // Don't scan the entire page index on every scroll or token resize.
  const overBudget = useMemo(
    () =>
      pages && pages.filter((page) => page.items).length > HISTORY_PAGE_BUDGET,
    [pages]
  );

  // Both directions reuse the original after cursor. Never cache a second
  // copy under a per-page query key, and serialize scroll-driven requests.
  const loadPage = useCallback(
    async (cursor: string, restoreIds?: string[]) => {
      if (pending.current) {
        // Explicit upward input takes priority over speculative overscan.
        if (restoreIds || !pending.current.restoreIds) return;
        pending.current.controller.abort();
      }
      const controller = new AbortController();
      pending.current = { controller, restoreIds };
      setLoading(restoreIds ? "restore" : "older");
      setFailedCursor(null);
      try {
        const page = await fetchHistoryPage(
          conversationId,
          controller.signal,
          cursor
        );
        const current = currentHistory();
        if (current) {
          if (!controller.signal.aborted) {
            const updated = applyHistoryPage(
              current,
              cursor,
              page,
              visible.current
            );
            if (updated !== current) client.setQueryData(queryKey, updated);
          }
        }
      } catch {
        if (!controller.signal.aborted) {
          if (restoreIds) setFailedCursor(cursor);
          else toast.error("Could not load older messages. Please try again.");
        }
      }
      if (pending.current?.controller === controller) {
        pending.current = null;
        setLoading(null);
      }
    },
    [client, conversationId, currentHistory, queryKey]
  );

  const onRangeChange = useCallback(
    (ids: string[], missing?: string) => {
      visible.current = new Set(ids);
      const request = pending.current;
      if (request) {
        if (
          !request.restoreIds ||
          request.restoreIds.some((id) => visible.current.has(id))
        )
          return;
        // A fast scroll skipped this page. Don't block the newly visible page.
        request.controller.abort();
        pending.current = null;
        setLoading(null);
      }

      if (!missing && !overBudget) return;
      const current = currentHistory();
      if (!current) return;
      if (missing) {
        if (missing === failedCursor) return;
        const slot = current.pages.find((page) => page.cursor === missing);
        if (slot && !slot.items) void loadPage(missing, slot.ids);
        return;
      }
      // Release any extra pages that were protected by a large viewport.
      const trimmed = limitPages(
        current.pages,
        HISTORY_PAGE_BUDGET,
        visible.current,
        0
      );
      if (trimmed !== current.pages)
        client.setQueryData(queryKey, { ...current, pages: trimmed });
    },
    [client, currentHistory, failedCursor, loadPage, overBudget, queryKey]
  );

  const { refetch, error, isFetchedAfterMount, data, isFetching } = query;
  const history = isFetchedAfterMount ? data : undefined;
  const cursor = history?.nextCursor;
  const hasPages = Boolean(history?.pages.length);
  const pagination = useMemo(() => {
    if (!cursor && !hasPages) return undefined;
    async function loadOlder() {
      if (cursor && currentHistory()?.nextCursor === cursor)
        await loadPage(cursor);
    }
    return {
      loadOlder: cursor ? loadOlder : undefined,
      loadingOlder: loading === "older",
      restoring: loading === "restore",
      onRangeChange,
      failedCursor,
      retry: () => setFailedCursor(null),
    };
  }, [
    cursor,
    hasPages,
    currentHistory,
    loadPage,
    loading,
    onRangeChange,
    failedCursor,
  ]);

  const reconcileHistory = useCallback(async () => {
    const result = await refetch({ cancelRefetch: true, throwOnError: true });
    if (!result.data) throw new Error("Conversation history was unavailable");
    return result.data.recent;
  }, [refetch]);

  return {
    history,
    pagination,
    loadError: !history && !isFetching ? error : null,
    retryHistory: refetch,
    reconcileHistory,
  };
}
