"use client";

import { useCallback, useRef, useState } from "react";
import type { HistoryListHandle } from "@/components/virtual-history-list";

export function useChatScroll() {
  const listRef = useRef<HistoryListHandle>(null);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const scrollToBottom = useCallback(
    () => listRef.current?.scrollToBottom(),
    []
  );

  return { listRef, isAtBottom, setIsAtBottom, scrollToBottom };
}
