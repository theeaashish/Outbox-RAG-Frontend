"use client";

import { useEffect, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { searchConversations } from "./api";
import { checkedConversationPage } from "./conversation-page";
import { conversationKeys } from "./keys";

export function useConversationSearch(
  input: string,
  { pageSize = 10, debounceMs = 300 } = {}
) {
  const term = input.trim();
  const [settled, setSettled] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSettled(term), debounceMs);
    return () => clearTimeout(timer);
  }, [term, debounceMs]);

  // Switch keys immediately to unsubscribe and abort the previous request.
  // Only start a new request once the input has settled.
  const searchable = term.length > 0 && Array.from(term).length <= 120;
  const query = useInfiniteQuery({
    queryKey: conversationKeys.search(term, pageSize),
    enabled: searchable && term === settled,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) =>
      checkedConversationPage(
        await searchConversations(term, { pageSize, after: pageParam, signal }),
        pageParam
      ),
    getNextPageParam: (page) => page.page_info.next_cursor,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  return {
    conversations: query.data?.pages.flatMap((page) => page.items) ?? [],
    pending: searchable && query.isPending,
    failed: query.isError,
    hasMore: query.hasNextPage,
    loadingMore: query.isFetchingNextPage,
    loadMore: () => query.fetchNextPage({ cancelRefetch: false }),
    retry: () =>
      query.isFetchNextPageError
        ? query.fetchNextPage({ cancelRefetch: false })
        : query.refetch(),
  };
}
