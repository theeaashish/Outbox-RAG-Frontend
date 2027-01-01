"use client";

import {
  memo,
  lazy,
  Suspense,
  useCallback,
  useId,
  useMemo,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { cx } from "@repo/ui";
import {
  VirtualHistoryList,
  type HistoryListHandle,
} from "@/components/virtual-history-list";
import type { EvictedRow } from "@/lib/cursor-pages";
import type { ReversePagination } from "@/hooks/use-reverse-infinite-scroll";
import type { ChatMessage } from "@/features/chat";
import {
  isThoughtsEntryExpanded,
  type ChatThoughtsSnapshot,
} from "../_hooks/use-chat-thoughts";
import { latestAssistantTurn } from "./assistant-turn";
import { ThoughtsTimeline } from "./thoughts-timeline";
import { buildTranscriptRows } from "./transcript-rows";

import { MessageActions } from "./message-actions";
import { SourcesPanel, SourcesTrigger } from "./sources-drawer";

const ChatMarkdown = lazy(() =>
  import("./chat-markdown").then((module) => ({ default: module.ChatMarkdown }))
);

interface ConversationTranscriptProps {
  pagination?: ReversePagination;
  listRef: Ref<HistoryListHandle>;
  onAtBottomChange: (value: boolean) => void;
  conversationId?: string;
  messages: ChatMessage[];
  olderMessages: (ChatMessage | EvictedRow)[];
  thoughts?: ChatThoughtsSnapshot;
  /** True while a turn is being submitted, streamed, or cancelled. */
  runInFlight: boolean;
  /**
   * Called with the prompt for the latest assistant reply.
   * Omitted when the composer cannot accept another turn.
   */
  onRetry?: (prompt: string) => void;
  /** Sticky bottom slot inside the same scroll container so edges stay aligned. */
  footer?: ReactNode;
}

export function ConversationTranscript({
  pagination,
  listRef,
  onAtBottomChange,
  conversationId,
  messages,
  olderMessages,
  thoughts,
  runInFlight,
  onRetry,
  footer,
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

  const hasActiveThoughts = Boolean(thoughts?.active?.visible);
  const { olderRows, recentRows } = useMemo(
    () =>
      buildTranscriptRows({
        older: olderMessages,
        recent: messages,
        activeThoughts: thoughts?.active,
        thoughtsByMessageId: thoughts?.byMessageId,
      }),
    [messages, olderMessages, thoughts?.active, thoughts?.byMessageId]
  );

  if (!messages.length && !olderMessages.length && !hasActiveThoughts) {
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
  const firstRowId = olderRows[0]?.id ?? recentRows[0]?.id;

  return (
    <VirtualHistoryList
      listRef={listRef}
      onAtBottomChange={onAtBottomChange}
      label="Conversation history"
      className="scrollbar-thin flex min-h-0 flex-1 flex-col"
      contentWrapperClassName="w-full shrink-0 px-4 sm:px-8"
      contentClassName="mx-auto w-full max-w-[660px]"
      gap={0}
      paddingStart={32}
      paddingEnd={footer ? 24 : 40}
      footer={footer}
      pagination={pagination}
      older={olderRows}
      recent={recentRows}
      renderItem={(row) => {
        const isFirst = row.id === firstRowId;
        if (row.kind === "thoughts") {
          const messageId = row.messageId ?? row.entry.assistantMessageId;
          const target = messageId
            ? ({ kind: "message", messageId } as const)
            : ({ kind: "active", runId: row.entry.runId } as const);
          return (
            <div className={isFirst ? undefined : "pt-6"}>
              <ThoughtsTimeline
                timeline={row.entry.timeline}
                failure={row.entry.failure}
                open={isThoughtsEntryExpanded(row.entry)}
                onOpenChange={(open) =>
                  thoughts?.setDisclosureOpen(target, open)
                }
              />
            </div>
          );
        }

        const message = row.message;
        return (
          <div className={cx(!isFirst && (row.compactTop ? "pt-2.5" : "pt-6"))}>
            <MessageBubble
              conversationId={conversationId}
              message={message}
              drawerOpen={openPanels.has(message.id)}
              onPanelChange={onPanelChange}
              isLatestAssistant={message.id === turn.id}
              onRetry={message.id === turn.id ? retry : undefined}
            />
          </div>
        );
      }}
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
          <div className="w-full text-[14px] leading-[1.65] text-neutral-800 dark:text-neutral-200">
            {message.content ? (
              <Suspense
                fallback={
                  <div className="whitespace-pre-wrap wrap-anywhere">
                    {message.content}
                  </div>
                }
              >
                <ChatMarkdown
                  content={message.content}
                  sources={sources}
                  isStreaming={isStreaming}
                  onSelectSource={handleSelectSource}
                />
              </Suspense>
            ) : isStreaming ? (
              <div
                className="inline-flex items-center gap-2 py-1 text-xs font-medium text-neutral-500 dark:text-neutral-400"
                role="status"
                aria-live="polite"
              >
                <span
                  className="inline-flex items-center gap-1"
                  aria-hidden="true"
                >
                  <span className="size-1.5 animate-pulse rounded-full bg-neutral-400 dark:bg-neutral-500" />
                  <span className="size-1.5 animate-pulse rounded-full bg-neutral-400 [animation-delay:200ms] dark:bg-neutral-500" />
                  <span className="size-1.5 animate-pulse rounded-full bg-neutral-400 [animation-delay:400ms] dark:bg-neutral-500" />
                </span>
                <span>
                  {sources.length > 0
                    ? "Synthesizing answer…"
                    : "Searching sources…"}
                </span>
              </div>
            ) : null}

            {showFooterBar ? (
              <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                {hasCitedSources ? (
                  <SourcesTrigger
                    count={citedSources.length}
                    open={drawerOpen}
                    panelId={sourcesPanelId}
                    onToggle={() => onPanelChange(message.id, !drawerOpen)}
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
          <div className="max-w-[78%] wrap-anywhere whitespace-pre-wrap rounded-[18px] bg-black/[0.045] px-4 py-2.5 text-[14px] leading-[1.55] text-neutral-900 dark:bg-white/[0.08] dark:text-neutral-100">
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
