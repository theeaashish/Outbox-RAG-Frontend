"use client";

import { memo, useCallback, useId, useState, type Ref } from "react";
import {
  VirtualHistoryList,
  type HistoryListHandle,
} from "@/components/virtual-history-list";
import type { EvictedRow } from "@/lib/cursor-pages";
import type { ReversePagination } from "@/hooks/use-reverse-infinite-scroll";
import type { ChatMessage } from "@/features/chat";
import { latestAssistantTurn } from "./assistant-turn";
import { ChatMarkdown } from "./chat-markdown";
import { MessageActions } from "./message-actions";
import { SourcesPanel, SourcesTrigger } from "./sources-drawer";

interface ConversationTranscriptProps {
  pagination?: ReversePagination;
  listRef: Ref<HistoryListHandle>;
  onAtBottomChange: (value: boolean) => void;
  conversationId?: string;
  messages: ChatMessage[];
  olderMessages: (ChatMessage | EvictedRow)[];
  /** True while a turn is being submitted, streamed, or cancelled. */
  runInFlight: boolean;
  /**
   * Called with the prompt for the latest assistant reply.
   * Omitted when the composer cannot accept another turn.
   */
  onRetry?: (prompt: string) => void;
}

export function ConversationTranscript({
  pagination,
  listRef,
  onAtBottomChange,
  conversationId,
  messages,
  olderMessages,
  runInFlight,
  onRetry,
}: ConversationTranscriptProps) {
  // A virtual row unmounts when it leaves the overscan range. Keep expanded
  // panels here so the row returns at the same height when revisited.
  const [openPanels, setOpenPanels] = useState(() => new Set<string>());
  const onPanelChange = useCallback((id: string, open: boolean) => {
    setOpenPanels((current) => {
      if (current.has(id) === open) return current;
      const next = new Set(current);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  if (!messages.length && !olderMessages.length) {
    return (
      <p className="py-8 text-center text-xs text-zinc-400 dark:text-zinc-500">
        Send a message to start this conversation.
      </p>
    );
  }

  const turn = latestAssistantTurn(messages, olderMessages);
  const prompt = turn.prompt;
  const retry =
    onRetry && !runInFlight && prompt ? () => onRetry(prompt) : undefined;

  return (
    <VirtualHistoryList
      listRef={listRef}
      onAtBottomChange={onAtBottomChange}
      label="Conversation history"
      className="scrollbar-thin min-h-0 flex-1 px-4 sm:px-8"
      contentClassName="mx-auto w-full max-w-2xl"
      gap={24}
      paddingStart={32}
      paddingEnd={40}
      pagination={pagination}
      older={olderMessages}
      recent={messages}
      renderItem={(message) => (
        <MessageBubble
          conversationId={conversationId}
          message={message}
          drawerOpen={openPanels.has(message.id)}
          onPanelChange={onPanelChange}
          isLatestAssistant={message.id === turn.id}
          onRetry={message.id === turn.id ? retry : undefined}
        />
      )}
    />
  );
}

interface MessageBubbleProps {
  drawerOpen: boolean;
  onPanelChange: (id: string, open: boolean) => void;
  conversationId?: string;
  message: ChatMessage;
  isLatestAssistant: boolean;
  onRetry?: () => void;
}

const MessageBubble = memo(
  function MessageBubble({
    drawerOpen,
    onPanelChange,
    conversationId,
    message,
    isLatestAssistant,
    onRetry,
  }: MessageBubbleProps) {
    const assistant = message.role === "assistant";
    const isStreaming = message.status === "streaming";
    const sources = message.sources;
    const citedSources = sources.filter((s) => Boolean(s.is_cited));
    const hasCitedSources = citedSources.length > 0;
    const showActions = !isStreaming && Boolean(message.content);
    const showFooterBar = hasCitedSources || showActions;

    const sourcesPanelId = useId();
    const [highlightedCitation, setHighlightedCitation] = useState<
      number | null
    >(null);

    const handleSelectSource = useCallback(
      (citation: number) => {
        onPanelChange(message.id, true);
        setHighlightedCitation(citation);
      },
      [message.id, onPanelChange]
    );

    return (
      <div className={assistant ? "group/turn w-full" : "flex justify-end"}>
        {assistant ? (
          <div className="w-full text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
            {message.content ? (
              <ChatMarkdown
                content={message.content}
                sources={sources}
                isStreaming={isStreaming}
                onSelectSource={handleSelectSource}
              />
            ) : isStreaming ? (
              <div
                className="inline-flex items-center gap-2 py-1 text-xs font-medium text-zinc-500 dark:text-zinc-400"
                role="status"
                aria-live="polite"
              >
                <span
                  className="inline-flex items-center gap-1"
                  aria-hidden="true"
                >
                  <span className="size-1.5 animate-pulse rounded-full bg-accent-500" />
                  <span className="size-1.5 animate-pulse rounded-full bg-accent-500 [animation-delay:200ms]" />
                  <span className="size-1.5 animate-pulse rounded-full bg-accent-500 [animation-delay:400ms]" />
                </span>
                <span>
                  {sources.length > 0
                    ? "Synthesizing answer…"
                    : "Searching sources…"}
                </span>
              </div>
            ) : null}

            {showFooterBar ? (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {hasCitedSources ? (
                  <SourcesTrigger
                    count={citedSources.length}
                    open={drawerOpen}
                    panelId={sourcesPanelId}
                    onToggle={() => onPanelChange(message.id, !drawerOpen)}
                  />
                ) : null}

                {hasCitedSources && showActions ? (
                  <span
                    aria-hidden="true"
                    className="hidden h-3.5 w-px bg-zinc-200 sm:inline-block dark:bg-zinc-800"
                  />
                ) : null}

                {showActions ? (
                  <MessageActions
                    messageId={message.id}
                    conversationId={conversationId}
                    rating={message.feedback}
                    content={message.content}
                    quiet={!isLatestAssistant}
                    onRetry={onRetry}
                  />
                ) : null}
              </div>
            ) : null}

            {hasCitedSources ? (
              <SourcesPanel
                messageId={message.id}
                panelId={sourcesPanelId}
                sources={citedSources}
                open={drawerOpen}
                highlightedCitation={highlightedCitation}
                scrollToHighlight
              />
            ) : null}
          </div>
        ) : (
          <div className="max-w-[80%] wrap-anywhere whitespace-pre-wrap rounded-3xl bg-zinc-100/90 px-4 py-2.5 text-sm leading-relaxed text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
            {message.content}
          </div>
        )}
      </div>
    );
  },
  (prev, next) =>
    prev.drawerOpen === next.drawerOpen &&
    prev.onPanelChange === next.onPanelChange &&
    prev.conversationId === next.conversationId &&
    prev.isLatestAssistant === next.isLatestAssistant &&
    prev.message.id === next.message.id &&
    prev.message.content === next.message.content &&
    prev.message.status === next.message.status &&
    prev.message.role === next.message.role &&
    prev.message.feedback === next.message.feedback &&
    prev.message.sources === next.message.sources &&
    prev.onRetry === next.onRetry
);
