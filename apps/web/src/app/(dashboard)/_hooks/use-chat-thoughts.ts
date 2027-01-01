"use client";

import { useCallback, useMemo, useReducer } from "react";
import {
  chatThoughtsReducer,
  createChatThoughtsState,
  type ThoughtsDisclosureTarget,
} from "./chat-thoughts-state";

export { isThoughtsEntryExpanded } from "./chat-thoughts-state";
export type ChatThoughtsSnapshot = ReturnType<
  typeof useChatThoughts
>["snapshot"];

// ConversationChatRuntime is keyed by conversationId, so navigation resets the reducer.
export function useChatThoughts(conversationId: string) {
  const [state, dispatch] = useReducer(
    chatThoughtsReducer,
    conversationId,
    createChatThoughtsState
  );
  const setDisclosureOpen = useCallback(
    (target: ThoughtsDisclosureTarget, open: boolean) => {
      dispatch({ type: "set-disclosure", target, open });
    },
    []
  );
  const snapshot = useMemo(
    () => ({
      active: state.active,
      byMessageId: state.byMessageId,
      setDisclosureOpen,
    }),
    [state, setDisclosureOpen]
  );
  return { snapshot, dispatch };
}
