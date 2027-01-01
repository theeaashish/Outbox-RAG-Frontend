"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useChat, type UIMessage } from "@tanstack/ai-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  type ChatEffort,
  type ComposerMode,
  type ComposerStatus,
  type ComposerSubmitData,
} from "@/components/ai-chat";
import {
  applyConversationTitleToCache,
  conversationKeys,
  type Message,
} from "@/features/conversations";
import {
  createAgUiChatConnection,
  mapBackendMessagesToUiMessages,
  mapUiMessagesToChatMessages,
  mapSavedMessage,
  protocolFailure,
  type AgUiRunFence,
  type ChatFailure,
  type ChatSource,
  type ChatStreamChunk,
} from "@/features/chat";

import {
  canSubmitTurn,
  dispatchRunChunk,
  dispatchRunCustomEvent,
  planPostReconcileSettlement,
  planRunSettlement,
} from "./chat-run";
import {
  shouldSuppressEmptyAssistantPlaceholder,
  toThoughtsBinding,
} from "./chat-thoughts-state";
import { useChatThoughts } from "./use-chat-thoughts";
import { useComposerEffort } from "./use-composer-effort";
import type { ConversationDraftStore } from "./conversation-draft";
import { useComposerModel } from "./use-composer-model";

type SettlementPhase = "idle" | "stopping" | "reconciling";

interface ActiveRun extends AgUiRunFence {
  stopRequested: boolean;
  error?: unknown;
  baseMessages: UIMessage[];
  prompt: string;
  recoverDraft: () => void;
}

function hasSavedPrompt(run: ActiveRun, history: Message[]): boolean {
  const previousIds = new Set(run.baseMessages.map((message) => message.id));
  return history.some(
    (message) =>
      message.role === "user" &&
      !previousIds.has(message.id) &&
      message.content.trim() === run.prompt.trim()
  );
}

interface UseChatComposerOptions {
  conversationId: string;
  history: Message[];
  reconcileHistory: () => Promise<Message[]>;
  initialEffort?: ChatEffort;
  draftStore: ConversationDraftStore;
}

const HISTORY_SYNC_ERROR =
  "Conversation history could not be refreshed. Reopen the conversation before sending another message.";

export function useChatComposer({
  conversationId,
  history,
  reconcileHistory,
  initialEffort,
  draftStore,
}: UseChatComposerOptions) {
  const queryClient = useQueryClient();
  const connection = useMemo(
    () => createAgUiChatConnection(conversationId),
    [conversationId]
  );
  const [initialMessages] = useState(() =>
    mapBackendMessagesToUiMessages(history)
  );
  const { model, setModel, modelOptions, isLoadingModels, shouldSendModel } =
    useComposerModel();
  const { snapshot: thoughts, dispatch: dispatchThoughts } =
    useChatThoughts(conversationId);
  const [baseMessages, setBaseMessages] = useState<UIMessage[]>();
  const [discardProvisional, setDiscardProvisional] = useState(false);

  const {
    effort,
    setEffort,
    balancedEnabled,
    effortNotice,
    setEffortNotice,
    clearEffortNotice,
    checkEffort,
  } = useComposerEffort(initialEffort);
  const [mode, setMode] = useState<ComposerMode>("agent");
  const [sources, setSources] = useState<ChatSource[]>([]);

  const [failure, setFailure] = useState<ChatFailure | null>(null);
  const [settlement, setSettlement] = useState<SettlementPhase>("idle");
  const [syncBlocked, setSyncBlocked] = useState(false);
  const [activeAssistantId, setActiveAssistantId] = useState<string | null>(
    null
  );
  const epochRef = useRef(0);
  const activeRunRef = useRef<ActiveRun | null>(null);
  const mountedRef = useRef(true);
  const stopRef = useRef<() => void>(() => undefined);

  const isCurrentRun = useCallback((run: ActiveRun) => {
    return mountedRef.current && activeRunRef.current === run;
  }, []);

  const stopForProtocolFailure = useCallback(
    (run: ActiveRun) => {
      if (!isCurrentRun(run)) return;

      run.phase = "stopping";
      run.terminal = { type: "error", code: "PROTOCOL_ERROR" };
      run.error = new Error("Invalid AG-UI protocol event");
      dispatchThoughts({
        type: "settle",
        ...toThoughtsBinding(run),
        outcome: "error",
        failure: protocolFailure(),
      });
      setSources([]);
      setActiveAssistantId(null);
      setDiscardProvisional(true);
      setSettlement("reconciling");
      stopRef.current();
    },
    [dispatchThoughts, isCurrentRun]
  );

  const handleChunk = useCallback(
    (chunk: ChatStreamChunk) => {
      const run = activeRunRef.current;
      if (!run || !isCurrentRun(run) || run.conversationId !== conversationId) {
        return;
      }

      const action = dispatchRunChunk(run, chunk);
      if (action.type === "protocol-error") {
        stopForProtocolFailure(run);
        return;
      }
      if (action.type === "assistant-started") {
        setActiveAssistantId(action.messageId);
        if (action.balancedRunId) {
          dispatchThoughts({
            type: "attach-assistant",
            conversationId: run.conversationId,
            epoch: run.epoch,
            runId: action.balancedRunId,
            assistantMessageId: action.messageId,
          });
        }
        return;
      }
      if (action.type === "text-content-seen") {
        dispatchThoughts({
          type: "text-content",
          conversationId: run.conversationId,
          epoch: run.epoch,
          runId: action.balancedRunId,
        });
        return;
      }
      if (action.type === "run-terminal") {
        dispatchThoughts({
          type: "settle",
          ...toThoughtsBinding(run),
          outcome: action.outcome,
          ...(action.failure ? { failure: action.failure } : {}),
        });
      }
    },
    [conversationId, dispatchThoughts, isCurrentRun, stopForProtocolFailure]
  );

  const handleCustomEvent = useCallback(
    (eventType: string, data: unknown) => {
      const run = activeRunRef.current;
      if (
        !run ||
        !isCurrentRun(run) ||
        run.conversationId !== conversationId ||
        run.phase !== "active"
      ) {
        return;
      }

      const result = dispatchRunCustomEvent(run, eventType, data);
      if (result.type === "balanced.metadata") {
        dispatchThoughts({
          type: "reserve",
          conversationId: run.conversationId,
          epoch: run.epoch,
          runId: result.runId,
        });
        return;
      }
      if (result.type === "balanced.progress") {
        dispatchThoughts({
          type: "progress",
          conversationId: run.conversationId,
          epoch: run.epoch,
          runId: result.runId,
          event: result.event,
        });
        return;
      }
      if (result.type === "citations" || result.type === "sources.final") {
        setSources(result.sources);
      }
      if (result.type === "conversation.title") {
        applyConversationTitleToCache(queryClient, {
          conversationId: result.conversationId,
          title: result.title,
        });
      }
      if (result.type === "protocol-error") stopForProtocolFailure(run);
    },
    [
      conversationId,
      dispatchThoughts,
      isCurrentRun,
      queryClient,
      stopForProtocolFailure,
    ]
  );

  const handleError = useCallback((error: Error) => {
    const run = activeRunRef.current;
    if (!run || !mountedRef.current || run.stopRequested) return;
    run.error = error;
  }, []);

  const {
    messages: uiMessages,
    sendMessage,
    stop,
    setMessages,
    status: chatStatus,
  } = useChat({
    connection,
    threadId: conversationId,
    initialMessages,
    queue: "drop",
    onChunk: handleChunk,
    onCustomEvent: handleCustomEvent,
    onError: handleError,
  });

  const messagesRef = useRef(uiMessages);
  useLayoutEffect(() => {
    messagesRef.current = uiMessages;
    stopRef.current = stop;
  }, [uiMessages, stop]);

  const finishRunState = useCallback(() => {
    setSources([]);
    activeRunRef.current = null;
    setActiveAssistantId(null);
    setBaseMessages(undefined);
    setSettlement("idle");
  }, []);

  const settleRun = useCallback(
    async (run: ActiveRun) => {
      if (!isCurrentRun(run)) return;

      const plan = planRunSettlement(run);
      if (!plan.finished) setSources([]);
      if (plan.failure) {
        setFailure(plan.failure);
        if (plan.failure.kind === "effort-unavailable") {
          setEffortNotice(plan.failure.message);
        }
      }
      if (plan.toastMessage) {
        toast.error(plan.toastMessage);
      }
      if (plan.thoughtsOutcome) {
        dispatchThoughts({
          type: "settle",
          ...toThoughtsBinding(run),
          outcome: plan.thoughtsOutcome,
          ...(plan.failure ? { failure: plan.failure } : {}),
        });
      }
      if (!plan.shouldReconcile) {
        run.recoverDraft();
        setMessages(run.baseMessages);
        finishRunState();
        return;
      }

      setDiscardProvisional(plan.discardProvisional);
      setSettlement(plan.phase);

      try {
        const canonicalHistory = await reconcileHistory();
        if (!isCurrentRun(run)) return;

        const final = planPostReconcileSettlement(plan, run, canonicalHistory);
        setDiscardProvisional(final.discardProvisional);
        if (final.kind === "finished") {
          dispatchThoughts({
            type: "reconcile",
            ...toThoughtsBinding(run),
            canonicalHistory,
          });
        } else {
          if (final.failure) {
            setFailure(final.failure);
            if (!hasSavedPrompt(run, canonicalHistory)) run.recoverDraft();
          }
          if (final.toastMessage) toast.error(final.toastMessage);
          dispatchThoughts({
            type: "settle",
            ...toThoughtsBinding(run),
            outcome: final.kind,
            ...(final.failure ? { failure: final.failure } : {}),
          });
        }

        setMessages(mapBackendMessagesToUiMessages(canonicalHistory));
        finishRunState();

        void queryClient.invalidateQueries({
          queryKey: conversationKeys.messages(conversationId),
          exact: true,
          refetchType: "none",
        });
      } catch {
        if (!isCurrentRun(run)) return;

        const syncFailure: ChatFailure = {
          kind: "transport",
          message: HISTORY_SYNC_ERROR,
          reconcile: true,
        };
        setMessages(run.baseMessages);
        // After a save timeout, the turn may already be persisted on the server.
        if (!plan.stopped && !plan.pendingSave) run.recoverDraft();
        setSyncBlocked(true);
        setFailure(syncFailure);
        dispatchThoughts({
          type: "settle",
          ...toThoughtsBinding(run),
          outcome: plan.stopped ? "stopped" : "error",
          ...(plan.stopped ? {} : { failure: plan.failure ?? syncFailure }),
        });
        finishRunState();
        toast.error(HISTORY_SYNC_ERROR);
      }
    },
    [
      conversationId,
      dispatchThoughts,
      finishRunState,
      isCurrentRun,
      queryClient,
      reconcileHistory,
      setEffortNotice,
      setMessages,
    ]
  );

  const submit = useCallback(
    async (
      data: ComposerSubmitData,
      source: "editor" | "retry" | "handoff"
    ) => {
      if (
        !canSubmitTurn({
          syncBlocked,
          settlement,
          hasActiveRun: Boolean(activeRunRef.current),
          chatStatus,
        })
      ) {
        return;
      }

      if (!checkEffort(data.effort)) {
        return;
      }

      const recoverDraft = draftStore.beginSubmission(
        data.text,
        source === "editor"
      );

      const run: ActiveRun = {
        conversationId,
        epoch: ++epochRef.current,
        phase: "awaiting-start",
        metadataSeen: false,
        citationsSeen: false,
        stopRequested: false,
        baseMessages: messagesRef.current,
        prompt: data.text,
        recoverDraft,
      };

      activeRunRef.current = run;
      dispatchThoughts({ type: "clear-active", conversationId });
      setBaseMessages(run.baseMessages);
      setDiscardProvisional(false);
      setSources([]);
      setActiveAssistantId(null);
      setFailure(null);

      const requestBody: { effort: ChatEffort; model?: string } = {
        effort: data.effort,
        ...(shouldSendModel && data.model ? { model: data.model } : {}),
      };

      try {
        await sendMessage(data.text, {
          whenBusy: "drop",
          body: requestBody,
        });
      } catch (error) {
        run.error = error;
      }

      await settleRun(run);
    },
    [
      checkEffort,
      draftStore,
      chatStatus,
      conversationId,
      dispatchThoughts,
      sendMessage,
      settleRun,
      settlement,
      shouldSendModel,
      syncBlocked,
    ]
  );

  const cancel = useCallback(() => {
    const run = activeRunRef.current;
    if (
      !run ||
      !isCurrentRun(run) ||
      run.phase === "terminal" ||
      run.phase === "stopping"
    ) {
      return;
    }

    run.stopRequested = true;
    run.phase = "stopping";
    dispatchThoughts({
      type: "settle",
      ...toThoughtsBinding(run),
      outcome: "stopped",
    });
    setSources([]);
    setActiveAssistantId(null);
    setDiscardProvisional(true);
    setSettlement("stopping");
    stop();
  }, [dispatchThoughts, isCurrentRun, stop]);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      epochRef.current += 1;
      activeRunRef.current = null;
      stop();
      void queryClient.invalidateQueries({
        queryKey: conversationKeys.chatHistory(conversationId),
        exact: true,
        refetchType: "none",
      });
    };
  }, [conversationId, queryClient, stop]);

  function getStatus(): ComposerStatus {
    if (settlement === "stopping") return "cancelling";
    if (settlement === "reconciling") return "idle";
    if (chatStatus === "submitted") return "submitting";
    if (chatStatus === "streaming") return "streaming";
    return failure ? "error" : "idle";
  }

  const visibleMessages =
    discardProvisional && baseMessages ? baseMessages : uiMessages;
  const savedMessages = useMemo(
    () =>
      new Map(
        history.map((message) => [
          message.id,
          mapSavedMessage(message, conversationId),
        ])
      ),
    [history, conversationId]
  );
  const committedMessageIds = useMemo(
    () => baseMessages && new Set(baseMessages.map((message) => message.id)),
    [baseMessages]
  );

  const suppressEmptyPlaceholder = shouldSuppressEmptyAssistantPlaceholder({
    settlement,
    hasFailure: failure !== null,
    activeThoughts: thoughts.active,
  });

  const messages = useMemo(
    () =>
      mapUiMessagesToChatMessages(visibleMessages, conversationId, {
        committedMessageIds,
        savedMessages,
        activeAssistantId,
        activeSources: sources,
        suppressEmptyPlaceholder,
      }),
    [
      activeAssistantId,
      committedMessageIds,
      conversationId,
      savedMessages,
      sources,
      suppressEmptyPlaceholder,
      visibleMessages,
    ]
  );

  return {
    model,
    setModel,
    effort,
    setEffort,
    balancedEnabled,
    effortNotice,
    clearEffortNotice,
    mode,
    setMode,
    status: getStatus(),
    submit,
    cancel,
    messages,
    thoughts,
    disabled: syncBlocked || settlement !== "idle",
    availableModels: modelOptions,
    isLoadingModels,
  };
}
