"use client";

import {
  useState,
  useCallback,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  ArrowDown02Icon,
  RefreshIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@repo/ui";
import {
  mapPageRows,
  type CursorPageSlot,
  type EvictedRow,
} from "@/lib/cursor-pages";
import type { ReversePagination } from "@/hooks/use-reverse-infinite-scroll";
import {
  AiChatComposer,
  DEFAULT_EFFORT,
  type ChatEffort,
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
import {
  useDashboardProjects,
  useProjectActions,
} from "@/app/(dashboard)/_components/sidebar/sidebar-data-provider";
import {
  createConversationDraftStore,
  type ConversationDraftStore,
} from "@/app/(dashboard)/_hooks/conversation-draft";
import { useChatComposer } from "@/app/(dashboard)/_hooks/use-chat-composer";
import { useChatScroll } from "@/app/(dashboard)/_hooks/use-chat-scroll";
import type { ChatThoughtsSnapshot } from "@/app/(dashboard)/_hooks/use-chat-thoughts";
import {
  type useConversationChatHistory,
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

export interface ConversationChatProps {
  chatHistory: ReturnType<typeof useConversationChatHistory>;
  conversationId: string;
  project?: ChatWelcomeProject;
}

interface ChatSurfaceComposer {
  model: Model;
  setModel: (model: Model) => void;
  effort: ChatEffort;
  setEffort: (effort: ChatEffort) => void;
  balancedEnabled: boolean;
  effortNotice: string | null;
  clearEffortNotice: () => void;
  mode: ComposerMode;
  setMode: (mode: ComposerMode) => void;
  status: ComposerStatus;
  submit: (data: ComposerSubmitData, source: "editor" | "retry") => void;
  cancel: () => void;
  disabled: boolean;
  availableModels?: readonly ChatModelOption[];
  isLoadingModels?: boolean;
}

const noop = () => undefined;
const inactiveComposer: ChatSurfaceComposer = {
  model: DEFAULT_MODEL,
  setModel: noop,
  effort: DEFAULT_EFFORT,
  setEffort: noop,
  balancedEnabled: false,
  effortNotice: null,
  clearEffortNotice: noop,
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
  chatHistory,
}: ConversationChatProps) {
  const { history, pagination, reconcileHistory, loadError, retryHistory } =
    chatHistory;
  if (loadError) {
    return (
      <div
        role="alert"
        className="flex min-h-64 flex-1 flex-col items-center justify-center px-6 py-16 text-center"
      >
        <div
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-black/[0.045] text-neutral-600 dark:bg-white/[0.07] dark:text-neutral-300"
        >
          <HugeiconsIcon
            icon={AlertCircleIcon}
            size={19}
            strokeWidth={1.65}
            aria-hidden
          />
        </div>
        <h2 className="mt-4 text-[16px] font-medium tracking-[-0.015em] text-balance text-neutral-900 dark:text-neutral-100">
          Couldn’t load this conversation
        </h2>
        <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-pretty text-neutral-500 dark:text-neutral-400">
          Check your connection and try loading the messages again.
        </p>
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => void retryHistory()}
          className="mt-5 h-[30px] gap-1.5 rounded-lg px-3 text-[13px]"
        >
          <HugeiconsIcon
            icon={RefreshIcon}
            size={14}
            strokeWidth={1.75}
            aria-hidden
          />
          <span>Retry</span>
        </Button>
      </div>
    );
  }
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
  const { projects } = useDashboardProjects();
  const { openNewChat, peekFirstMessage, takeFirstMessage } =
    useProjectActions();
  const [initialEffort] = useState(
    () => peekFirstMessage(conversationId)?.effort
  );
  const [draftStore] = useState(createConversationDraftStore);
  const composer = useChatComposer({
    conversationId,
    history,
    reconcileHistory,
    initialEffort,
    draftStore,
  });
  // Keep older pages out of the live chat client and outgoing stream requests.
  const past = useMemo(
    () =>
      mapPageRows(older, (message) => mapSavedMessage(message, conversationId)),
    [older, conversationId]
  );
  const { submit } = composer;

  useEffect(() => {
    // Wait until React's development-only effect cleanup has passed.
    const timer = window.setTimeout(() => {
      const firstMessage = takeFirstMessage(conversationId);
      if (firstMessage) void submit(firstMessage, "handoff");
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
      thoughts={composer.thoughts}
      pagination={pagination}
      composer={composer}
      draftStore={draftStore}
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
  thoughts,
  composer,
  draftStore,
  project,
  projects,
  onProjectChange,
  pagination,
  isLoadingHistory = false,
}: {
  conversationId: string;
  messages: ChatMessage[];
  olderMessages?: (ChatMessage | EvictedRow)[];
  thoughts?: ChatThoughtsSnapshot;
  composer: ChatSurfaceComposer;
  draftStore?: ConversationDraftStore;
  project?: ChatWelcomeProject;
  projects?: readonly ChatWelcomeProject[];
  onProjectChange?: (projectId: string) => void;
  pagination?: ReversePagination;
  isLoadingHistory?: boolean;
}) {
  const { listRef, setIsAtBottom, scrollToBottom, isAtBottom } =
    useChatScroll();

  const { submit } = composer;
  const handleSubmit = useCallback(
    (data: ComposerSubmitData, source: "editor" | "retry") => {
      submit(data, source);
      requestAnimationFrame(scrollToBottom);
    },
    [submit, scrollToBottom]
  );

  const runInFlight =
    composer.status === "submitting" ||
    composer.status === "streaming" ||
    composer.status === "cancelling";

  const handleRetry = useCallback(
    (text: string) => {
      if (composer.disabled || runInFlight) return;

      handleSubmit(
        {
          text,
          model: composer.model,
          effort: composer.effort,
          mode: composer.mode,
          attachments: [],
        },
        "retry"
      );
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

  const hasActiveThoughts = Boolean(thoughts?.active?.visible);
  const hasMessages =
    olderMessages.length > 0 || messages.length > 0 || hasActiveThoughts;
  const showEmptyWelcome = !isLoadingHistory && !hasMessages;
  const composerElement = (
    <DraftComposer
      composer={composer}
      draftStore={draftStore}
      handleSubmit={handleSubmit}
      project={project}
      projects={projects}
      onProjectChange={onProjectChange}
      runInFlight={runInFlight}
      welcome={showEmptyWelcome}
    />
  );
  if (showEmptyWelcome) return composerElement;

  const floatingComposer = (
    <div className="pointer-events-none sticky bottom-0 z-10 mt-auto w-full shrink-0 px-4 pb-4 sm:px-8">
      {/* Subtle scrim strictly below the composer pill so footer controls stay
          readable without blocking content above or beside the pill. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-white from-58% via-white/95 via-72% to-transparent dark:from-[#141414] dark:from-58% dark:via-[#141414]/95 dark:via-72%"
      />

      <div className="relative mx-auto w-full max-w-[660px]">
        {/* Floating Scroll to Bottom Button anchored directly above composer */}
        {!isAtBottom && hasMessages && (
          <div className="pointer-events-none absolute inset-x-0 bottom-full z-10 flex justify-center pb-3">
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

        {composerElement}
      </div>
    </div>
  );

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
        <>
          <div
            className="flex min-h-0 flex-1 flex-col px-4 sm:px-8"
            aria-label="Loading conversation"
          >
            <div className="mx-auto flex w-full max-w-[660px] flex-1 flex-col justify-center gap-3 py-8">
              <div className="ms-auto h-9 w-56 animate-pulse rounded-2xl bg-neutral-100 dark:bg-[#222222]" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-neutral-100 dark:bg-[#222222]" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-neutral-100 dark:bg-[#222222]" />
            </div>
          </div>
          {floatingComposer}
        </>
      ) : (
        <ConversationTranscript
          listRef={listRef}
          onAtBottomChange={setIsAtBottom}
          pagination={pagination}
          conversationId={conversationId}
          olderMessages={olderMessages}
          messages={messages}
          thoughts={thoughts}
          runInFlight={runInFlight}
          onRetry={composer.disabled || runInFlight ? undefined : handleRetry}
          footer={floatingComposer}
        />
      )}
    </div>
  );
}

// Draft changes stay inside the subscribed DraftComposer, outside the virtual list's render loop.
function DraftComposer({
  composer,
  draftStore,
  handleSubmit,
  project,
  projects,
  onProjectChange,
  welcome,
  runInFlight,
}: {
  composer: ChatSurfaceComposer;
  draftStore?: ConversationDraftStore;
  handleSubmit: ChatSurfaceComposer["submit"];
  project?: ChatWelcomeProject;
  projects?: readonly ChatWelcomeProject[];
  onProjectChange?: (id: string) => void;
  welcome: boolean;
  runInFlight: boolean;
}) {
  const [store] = useState(() => draftStore ?? createConversationDraftStore());
  const draft = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot
  );

  const composerElement = (
    <AiChatComposer
      value={draft}
      onChange={store.setValue}
      model={composer.model}
      effort={composer.effort}
      balancedEnabled={composer.balancedEnabled}
      onModelChange={composer.setModel}
      onEffortChange={composer.setEffort}
      effortNotice={composer.effortNotice}
      onDismissEffortNotice={composer.clearEffortNotice}
      mode={composer.mode}
      onModeChange={composer.setMode}
      models={composer.availableModels}
      modelSelectorDisabled={composer.disabled || composer.isLoadingModels}
      effortSelectorDisabled={composer.disabled || !composer.balancedEnabled}
      modeSelectorDisabled
      status={composer.status}
      onSubmit={(data) => handleSubmit(data, "editor")}
      onCancel={composer.cancel}
      project={project}
      projects={projects}
      onProjectChange={onProjectChange}
      projectSelectorDisabled={composer.disabled || runInFlight}
      disabled={composer.disabled}
    />
  );

  if (!welcome) return composerElement;
  return (
    <ChatWelcome
      project={project}
      hidePrompts={composer.disabled || !!draft || runInFlight}
      onPrompt={store.setValue}
    >
      {composerElement}
    </ChatWelcome>
  );
}
