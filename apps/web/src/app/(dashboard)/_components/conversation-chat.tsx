"use client";

import { useCallback, useEffect, useMemo } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown02Icon } from "@hugeicons/core-free-icons";
import {
  mapPageRows,
  type CursorPageSlot,
  type EvictedRow,
} from "@/lib/cursor-pages";
import type { ReversePagination } from "@/hooks/use-reverse-infinite-scroll";
import {
  AiChatComposer,
  DEFAULT_EFFORT,
  type ChatModelOption,
  type ComposerMode,
  type ComposerStatus,
  type ComposerSubmitData,
  type Model,
} from "@/components/ai-chat";
import {
  ChatWelcome,
  type ChatWelcomeProject,
} from "@/app/(dashboard)/_components/chat-welcome";
import { ConversationTranscript } from "@/app/(dashboard)/_components/transcript";
import { useDashboardProjects } from "@/app/(dashboard)/_components/sidebar/sidebar-data-provider";
import { useChatComposer } from "@/app/(dashboard)/_hooks/use-chat-composer";
import { useChatScroll } from "@/app/(dashboard)/_hooks/use-chat-scroll";
import {
  useConversationChatHistory,
  type Message,
} from "@/features/conversations";
import {
  mapSavedMessage,
  messagesAfterHistory,
  DEFAULT_MODEL,
  FALLBACK_CHAT_MODELS,
  formatChatModelOption,
  type ChatMessage,
} from "@/features/chat";

interface ConversationChatProps {
  conversationId: string;
  project?: ChatWelcomeProject;
}

interface ChatSurfaceComposer {
  draft: string;
  setDraft: (value: string) => void;
  model: Model;
  setModel: (model: Model) => void;
  effort: number;
  setEffort: (effort: number) => void;
  mode: ComposerMode;
  setMode: (mode: ComposerMode) => void;
  status: ComposerStatus;
  submit: (data: ComposerSubmitData) => void;
  cancel: () => void;
  disabled: boolean;
  availableModels?: readonly ChatModelOption[];
  isLoadingModels?: boolean;
}

const noop = () => undefined;
const inactiveComposer: ChatSurfaceComposer = {
  draft: "",
  setDraft: noop,
  model: DEFAULT_MODEL,
  setModel: noop,
  effort: DEFAULT_EFFORT,
  setEffort: noop,
  mode: "agent",
  setMode: noop,
  status: "idle",
  submit: noop,
  cancel: noop,
  disabled: true,
  availableModels: FALLBACK_CHAT_MODELS.map(formatChatModelOption),
  isLoadingModels: false,
};

export function ConversationChat({
  conversationId,
  project,
}: ConversationChatProps) {
  return (
    <ConversationHistoryGate
      key={conversationId}
      conversationId={conversationId}
      project={project}
    />
  );
}

function ConversationHistoryGate({
  conversationId,
  project,
}: ConversationChatProps) {
  const { history, pagination, reconcileHistory } =
    useConversationChatHistory(conversationId);

  if (!history) {
    return (
      <ChatSurface
        conversationId={conversationId}
        messages={[]}
        composer={inactiveComposer}
        project={project}
        isLoadingHistory
      />
    );
  }

  return (
    <ConversationChatRuntime
      key={conversationId}
      conversationId={conversationId}
      history={history.recent}
      older={history.pages}
      pagination={pagination}
      reconcileHistory={reconcileHistory}
      project={project}
    />
  );
}

function ConversationChatRuntime({
  older,
  pagination,
  conversationId,
  history,
  reconcileHistory,
  project,
}: {
  conversationId: string;
  history: Message[];
  older: CursorPageSlot<Message>[];
  pagination?: ReversePagination;
  reconcileHistory: () => Promise<Message[]>;
  project?: ChatWelcomeProject;
}) {
  const composer = useChatComposer({
    conversationId,
    history,
    reconcileHistory,
  });
  // Keep older pages out of the live chat client and outgoing stream requests.
  const past = useMemo(
    () =>
      mapPageRows(older, (message) => mapSavedMessage(message, conversationId)),
    [older, conversationId]
  );
  const { projects, openNewChat, takeFirstMessage } = useDashboardProjects();
  const { submit } = composer;

  useEffect(() => {
    // Wait until React's development-only effect cleanup has passed.
    const timer = window.setTimeout(() => {
      const firstMessage = takeFirstMessage(conversationId);
      if (firstMessage) void submit(firstMessage);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [conversationId, submit, takeFirstMessage]);

  const handleProjectChange = useCallback(
    (nextProjectId: string) => {
      if (!nextProjectId || nextProjectId === project?.id) return;
      openNewChat(nextProjectId);
    },
    [openNewChat, project?.id]
  );

  return (
    <ChatSurface
      conversationId={conversationId}
      messages={messagesAfterHistory(composer.messages, past)}
      olderMessages={past}
      pagination={pagination}
      composer={composer}
      project={project}
      projects={projects}
      onProjectChange={handleProjectChange}
    />
  );
}

const emptyMessages: ChatMessage[] = [];

function ChatSurface({
  olderMessages = emptyMessages,
  conversationId,
  messages,
  composer,
  project,
  projects,
  onProjectChange,
  pagination,
  isLoadingHistory = false,
}: {
  conversationId: string;
  messages: ChatMessage[];
  olderMessages?: (ChatMessage | EvictedRow)[];
  composer: ChatSurfaceComposer;
  project?: ChatWelcomeProject;
  projects?: readonly ChatWelcomeProject[];
  onProjectChange?: (projectId: string) => void;
  pagination?: ReversePagination;
  isLoadingHistory?: boolean;
}) {
  const { listRef, setIsAtBottom, scrollToBottom, isAtBottom } =
    useChatScroll();

  const handleSubmit = useCallback(
    (data: ComposerSubmitData) => {
      composer.submit(data);
      requestAnimationFrame(scrollToBottom);
    },
    [composer, scrollToBottom]
  );

  const runInFlight =
    composer.status === "submitting" ||
    composer.status === "streaming" ||
    composer.status === "cancelling";

  const handleRetry = useCallback(
    (text: string) => {
      if (composer.disabled || runInFlight) return;

      handleSubmit({
        text,
        model: composer.model,
        effort: composer.effort,
        mode: composer.mode,
        attachments: [],
      });
    },
    [
      composer.disabled,
      composer.model,
      composer.effort,
      composer.mode,
      runInFlight,
      handleSubmit,
    ]
  );

  const composerElement = (
    <AiChatComposer
      value={composer.draft}
      onChange={composer.setDraft}
      model={composer.model}
      effort={composer.effort}
      onModelChange={composer.setModel}
      onEffortChange={composer.setEffort}
      mode={composer.mode}
      onModeChange={composer.setMode}
      models={composer.availableModels}
      modelSelectorDisabled={composer.disabled || composer.isLoadingModels}
      effortSelectorDisabled
      modeSelectorDisabled
      status={composer.status}
      onSubmit={handleSubmit}
      onCancel={composer.cancel}
      project={project}
      projects={projects}
      onProjectChange={onProjectChange}
      projectSelectorDisabled={composer.disabled || runInFlight}
      contextUsage={undefined}
      disabled={composer.disabled}
    />
  );

  const hasMessages = olderMessages.length > 0 || messages.length > 0;
  const showEmptyWelcome = !isLoadingHistory && !hasMessages;

  if (showEmptyWelcome) {
    return (
      <ChatWelcome
        project={project}
        hidePrompts={composer.disabled || !!composer.draft || runInFlight}
        onPrompt={composer.setDraft}
      >
        {composerElement}
      </ChatWelcome>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      {pagination?.loadingOlder && (
        <div
          role="status"
          className="pointer-events-none absolute top-2 z-10 self-center rounded-full bg-neutral-100 px-3 py-1 text-xs text-neutral-600 dark:bg-[#222222] dark:text-neutral-300"
        >
          Loading older messages…
        </div>
      )}
      {isLoadingHistory ? (
        <div
          className="mx-auto flex w-full max-w-[660px] flex-1 flex-col justify-center gap-3 px-4 py-8"
          aria-label="Loading conversation"
        >
          <div className="ml-auto h-9 w-56 animate-pulse rounded-2xl bg-neutral-100 dark:bg-[#222222]" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-neutral-100 dark:bg-[#222222]" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-neutral-100 dark:bg-[#222222]" />
        </div>
      ) : (
        <ConversationTranscript
          listRef={listRef}
          onAtBottomChange={setIsAtBottom}
          pagination={pagination}
          conversationId={conversationId}
          olderMessages={olderMessages}
          messages={messages}
          runInFlight={runInFlight}
          onRetry={composer.disabled || runInFlight ? undefined : handleRetry}
        />
      )}

      {/* Fixed bottom composer area with anchored scroll button */}
      <div className="relative shrink-0 px-4 pb-4 pt-2 sm:px-8">
        {/* Floating Scroll to Bottom Button anchored directly above composer */}
        {!isAtBottom && hasMessages && (
          <div className="pointer-events-none absolute bottom-full left-0 right-0 z-10 flex justify-center pb-3">
            <button
              type="button"
              onClick={scrollToBottom}
              className="pointer-events-auto flex size-8 cursor-pointer items-center justify-center rounded-full border border-black/[0.08] bg-white text-neutral-600 shadow-xs transition-colors hover:bg-neutral-50 hover:text-neutral-950 dark:border-white/[0.1] dark:bg-[#1f1f1f] dark:text-neutral-300 dark:hover:bg-[#262626] dark:hover:text-neutral-50"
              aria-label="Scroll to bottom"
            >
              <HugeiconsIcon
                icon={ArrowDown02Icon}
                size={15}
                strokeWidth={1.8}
                aria-hidden
              />
            </button>
          </div>
        )}

        <div className="mx-auto w-full max-w-[660px]">{composerElement}</div>
      </div>
    </div>
  );
}
