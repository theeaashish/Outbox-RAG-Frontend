"use client";

import { useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { listConversations } from "./api";
import { checkedConversationPage } from "./conversation-page";
import { conversationKeys } from "./keys";

export function useProjectConversations(knowledgeBaseId: string, pageSize = 5) {
  const [limit, setLimit] = useState(pageSize);
  const query = useInfiniteQuery({
    queryKey: [...conversationKeys.pages(knowledgeBaseId), pageSize],
    enabled: Boolean(knowledgeBaseId),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const page = await listConversations(knowledgeBaseId, {
        pageSize,
        after: pageParam,
        signal,
      });
      return checkedConversationPage(page, pageParam);
    },
    getNextPageParam: (page) => page.page_info.next_cursor,
    // A stale infinite query would replay every page when reopened.
    staleTime: (query) =>
      (query.state.data?.pages.length ?? 0) > 1 ? Infinity : 120_000,
    gcTime: 300_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const conversations = items.slice(0, limit);
  const nextLimit = conversations.length + pageSize;

  async function loadMore() {
    if (query.isFetching) return;
    if (items.length < nextLimit && query.hasNextPage) {
      const result = await query.fetchNextPage({ cancelRefetch: false });
      if (
        result.isError ||
        result.data?.pages.length === query.data?.pages.length
      )
        return;
    }
    setLimit(nextLimit);
  }

  return {
    conversations,
    hasMore: items.length > limit || query.hasNextPage,
    canShowLess: conversations.length > pageSize,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isLoadingMore: query.isFetchingNextPage,
    isError: query.isError && !query.isFetchNextPageError,
    isLoadMoreError: query.isFetchNextPageError,
    retry: query.refetch,
    loadMore,
    showLess: () => setLimit(pageSize),
  };
}
