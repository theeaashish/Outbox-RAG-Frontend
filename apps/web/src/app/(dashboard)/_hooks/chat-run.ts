import {
  BALANCED_PROGRESS_EVENT_NAME,
  classifyChatFailure,
  observeCustomEvent,
  observeRunEvent,
  parseBalancedProgressCustomEvent,
  type AgUiRunFence,
  type BalancedProgressEvent,
  type ChatFailure,
  type ChatStreamChunk,
  type CustomEventResult,
  type ThoughtsTerminalStatus,
} from "@/features/chat";
import type { Message } from "@/features/conversations";

export interface RunSettlementInput {
  assistantMessageId?: string;
  terminal?: AgUiRunFence["terminal"];
  stopRequested: boolean;
  error?: unknown;
  runId?: string;
  effort?: AgUiRunFence["effort"];
}

export interface PreReconcileSettlement {
  stopped: boolean;
  finished: boolean;
  pendingSave: boolean;
  failure: ChatFailure | null;
  toastMessage: string | null;
  shouldReconcile: boolean;
  discardProvisional: boolean;
  phase: "idle" | "stopping" | "reconciling";
  thoughtsOutcome?: ThoughtsTerminalStatus;
}

export function shouldToastRunFailure(
  run: Pick<RunSettlementInput, "effort">,
  failure: ChatFailure
): boolean {
  return failure.kind !== "effort-unavailable" && run.effort !== "balanced";
}

export type PostReconcileSettlement =
  | {
      kind: "finished";
      discardProvisional: false;
      failure: null;
      toastMessage: null;
    }
  | {
      kind: "stopped";
      discardProvisional: true;
      failure: null;
      toastMessage: null;
    }
  | {
      kind: "error";
      discardProvisional: true;
      failure: ChatFailure;
      toastMessage: string | null;
    };

export type DispatchedCustomEvent =
  | CustomEventResult
  | { type: "balanced.metadata"; runId: string }
  | { type: "balanced.progress"; runId: string; event: BalancedProgressEvent };

export type DispatchedRunChunk =
  | { type: "ignored" }
  | { type: "protocol-error" }
  | { type: "accepted" }
  | { type: "assistant-started"; messageId: string; balancedRunId?: string }
  | { type: "text-content-seen"; balancedRunId: string }
  | {
      type: "run-terminal";
      outcome: ThoughtsTerminalStatus;
      failure?: ChatFailure;
    };

export function canSubmitTurn(state: {
  syncBlocked: boolean;
  settlement: "idle" | "stopping" | "reconciling";
  hasActiveRun: boolean;
  chatStatus: string;
}): boolean {
  return (
    !state.syncBlocked &&
    state.settlement === "idle" &&
    !state.hasActiveRun &&
    state.chatStatus !== "submitted" &&
    state.chatStatus !== "streaming"
  );
}

export function classifyRunFailure(run: RunSettlementInput): ChatFailure {
  return classifyChatFailure({
    ...(run.terminal?.type === "error" && run.terminal.code
      ? { code: run.terminal.code }
      : {}),
    ...(run.error !== undefined ? { error: run.error } : {}),
    streamStarted: Boolean(run.runId),
  });
}

function isSaveTimeout(run: Pick<AgUiRunFence, "terminal">): boolean {
  return (
    run.terminal?.type === "error" &&
    run.terminal.code === "FINALIZATION_TIMEOUT"
  );
}

export function planRunSettlement(
  run: RunSettlementInput
): PreReconcileSettlement {
  const stopped = run.stopRequested || run.terminal?.type === "cancelled";
  const finished = run.terminal?.type === "finished" && !stopped;
  // A save can commit after the stream times out. Wait for history before reporting failure.
  const pendingSave = isSaveTimeout(run) && !stopped;
  const failure =
    finished || stopped || pendingSave ? null : classifyRunFailure(run);
  const toastMessage =
    failure && shouldToastRunFailure(run, failure) ? failure.message : null;

  const shouldReconcile = failure?.reconcile ?? true;
  return {
    stopped,
    finished,
    pendingSave,
    failure,
    toastMessage,
    shouldReconcile,
    discardProvisional: !finished && !pendingSave,
    phase: !shouldReconcile ? "idle" : stopped ? "stopping" : "reconciling",
    thoughtsOutcome: stopped ? "stopped" : failure ? "error" : undefined,
  };
}

export function planPostReconcileSettlement(
  initial: PreReconcileSettlement,
  run: RunSettlementInput,
  history: readonly Pick<Message, "id" | "role">[]
): PostReconcileSettlement {
  // Re-check terminal state in case a late RUN_ERROR or cancel landed
  // while canonical history was in flight.
  const finalStopped =
    initial.stopped || run.stopRequested || run.terminal?.type === "cancelled";
  if (finalStopped) {
    return {
      kind: "stopped",
      discardProvisional: true,
      failure: null,
      toastMessage: null,
    };
  }

  const saveConfirmed =
    isSaveTimeout(run) &&
    history.some(
      (message) =>
        message.role === "assistant" && message.id === run.assistantMessageId
    );
  if ((initial.finished && run.terminal?.type !== "error") || saveConfirmed) {
    return {
      kind: "finished",
      discardProvisional: false,
      failure: null,
      toastMessage: null,
    };
  }
  const failure = initial.failure ?? classifyRunFailure(run);
  return {
    kind: "error",
    discardProvisional: true,
    failure,
    toastMessage:
      !initial.failure && shouldToastRunFailure(run, failure)
        ? failure.message
        : null,
  };
}

/**
 * Route an AG-UI run chunk through protocol validation and return the single
 * state transition for `useChatComposer` (and integration tests).
 */
export function dispatchRunChunk(
  run: AgUiRunFence,
  chunk: ChatStreamChunk
): DispatchedRunChunk {
  const hadTextContent = Boolean(run.textContentSeen);
  const result = observeRunEvent(run, chunk);
  if (result === "protocol-error") return { type: "protocol-error" };
  if (result !== "accepted") return { type: "ignored" };

  if (
    run.phase === "active" &&
    chunk.type === "TEXT_MESSAGE_START" &&
    chunk.role === "assistant"
  ) {
    return {
      type: "assistant-started",
      messageId: chunk.messageId,
      ...(run.effort === "balanced" && run.runId
        ? { balancedRunId: run.runId }
        : {}),
    };
  }

  if (
    !hadTextContent &&
    run.textContentSeen &&
    run.effort === "balanced" &&
    run.runId
  ) {
    return { type: "text-content-seen", balancedRunId: run.runId };
  }

  if (chunk.type === "RUN_FINISHED") {
    return {
      type: "run-terminal",
      outcome: run.terminal?.type === "cancelled" ? "stopped" : "completed",
    };
  }

  if (chunk.type === "RUN_ERROR" && !isSaveTimeout(run)) {
    return {
      type: "run-terminal",
      outcome: "error",
      failure: classifyRunFailure({
        terminal: run.terminal,
        stopRequested: false,
        runId: run.runId,
      }),
    };
  }

  return { type: "accepted" };
}

/**
 * Route an AG-UI custom event through protocol validation and private Balanced
 * progress decoding. Spoofed, malformed, non-Balanced, or mismatched progress
 * events are ignored non-fatally.
 */
export function dispatchRunCustomEvent(
  run: AgUiRunFence,
  eventType: string,
  data: unknown
): DispatchedCustomEvent {
  if (eventType === BALANCED_PROGRESS_EVENT_NAME) {
    if (run.phase !== "active" || run.effort !== "balanced" || !run.runId) {
      return { type: "ignored" };
    }
    const parsed = parseBalancedProgressCustomEvent(eventType, data);
    if (!parsed || parsed.runId !== run.runId) {
      return { type: "ignored" };
    }
    return {
      type: "balanced.progress",
      runId: parsed.runId,
      event: parsed.event,
    };
  }

  const result = observeCustomEvent(run, eventType, data);
  if (
    eventType === "metadata" &&
    result.type === "accepted" &&
    run.effort === "balanced" &&
    run.runId
  ) {
    return { type: "balanced.metadata", runId: run.runId };
  }
  return result;
}
