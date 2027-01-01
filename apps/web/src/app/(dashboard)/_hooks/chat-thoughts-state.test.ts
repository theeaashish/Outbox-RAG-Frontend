import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiError } from "@/lib/api";
import {
  BALANCED_DISABLED_BACKEND_MESSAGE,
  BALANCED_PROGRESS_EVENT_NAME,
  type AgUiRunFence,
  type ChatFailure,
  type ChatStreamChunk,
} from "@/features/chat";
import {
  canSubmitTurn,
  dispatchRunChunk,
  dispatchRunCustomEvent,
  planPostReconcileSettlement,
  planRunSettlement,
  shouldToastRunFailure,
} from "./chat-run";
import {
  chatThoughtsReducer,
  createChatThoughtsState,
  isThoughtsEntryExpanded,
  shouldSuppressEmptyAssistantPlaceholder,
} from "./chat-thoughts-state";

const CONVERSATION_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_CONVERSATION_ID = "99999999-9999-4999-8999-999999999999";

function createFence(overrides: Partial<AgUiRunFence> = {}): AgUiRunFence {
  return {
    conversationId: CONVERSATION_ID,
    epoch: 1,
    phase: "active",
    runId: "run-1",
    metadataSeen: false,
    citationsSeen: false,
    ...overrides,
  };
}

describe("chat-thoughts-state", () => {
  it("reserves active slot only for Balanced metadata and ignores spoofed/mismatched progress", () => {
    const fastRun = createFence();
    assert.deepEqual(
      dispatchRunCustomEvent(fastRun, "metadata", {
        conversationId: CONVERSATION_ID,
        sourceCount: 0,
      }),
      { type: "accepted" }
    );
    assert.equal(fastRun.effort, undefined);
    assert.deepEqual(
      dispatchRunCustomEvent(fastRun, BALANCED_PROGRESS_EVENT_NAME, {
        runId: "run-1",
        event: { type: "STEP_STARTED", stepName: "planning" },
      }),
      { type: "ignored" }
    );

    const balancedRun = createFence({ runId: "run-balanced" });
    assert.deepEqual(
      dispatchRunCustomEvent(balancedRun, "metadata", {
        conversationId: CONVERSATION_ID,
        effort: "balanced",
      }),
      { type: "balanced.metadata", runId: "run-balanced" }
    );
    assert.deepEqual(
      dispatchRunCustomEvent(balancedRun, BALANCED_PROGRESS_EVENT_NAME, {
        runId: "other-run",
        event: { type: "STEP_STARTED", stepName: "planning" },
      }),
      { type: "ignored" }
    );
    assert.deepEqual(
      dispatchRunCustomEvent(balancedRun, BALANCED_PROGRESS_EVENT_NAME, {
        runId: "run-balanced",
        event: { type: "STEP_STARTED", stepName: "invalid" },
      }),
      { type: "ignored" }
    );

    assert.equal(
      dispatchRunCustomEvent(balancedRun, BALANCED_PROGRESS_EVENT_NAME, {
        runId: "run-balanced",
        event: { type: "STEP_STARTED", stepName: "planning" },
      }).type,
      "balanced.progress"
    );
  });

  it("reveals active slot on first valid step or early terminal stop/error", () => {
    let state = chatThoughtsReducer(createChatThoughtsState(CONVERSATION_ID), {
      type: "reserve",
      conversationId: CONVERSATION_ID,
      epoch: 1,
      runId: "run-1",
    });
    assert.equal(state.active?.visible, false);
    assert.equal(
      shouldSuppressEmptyAssistantPlaceholder({
        settlement: "idle",
        hasFailure: false,
        activeThoughts: state.active,
      }),
      false
    );

    // Non-step progress before any step does not reveal the slot.
    assert.equal(
      chatThoughtsReducer(state, {
        type: "progress",
        conversationId: CONVERSATION_ID,
        epoch: 1,
        runId: "run-1",
        event: { type: "REASONING_START", messageId: "span-1" },
      }),
      state
    );

    state = chatThoughtsReducer(state, {
      type: "progress",
      conversationId: CONVERSATION_ID,
      epoch: 1,
      runId: "run-1",
      event: { type: "STEP_STARTED", stepName: "planning" },
    });
    assert.equal(state.active?.visible, true);
    assert.equal(
      shouldSuppressEmptyAssistantPlaceholder({
        settlement: "idle",
        hasFailure: false,
        activeThoughts: state.active,
      }),
      true
    );

    const earlyStop = chatThoughtsReducer(
      chatThoughtsReducer(createChatThoughtsState(CONVERSATION_ID), {
        type: "reserve",
        conversationId: CONVERSATION_ID,
        epoch: 2,
        runId: "run-2",
      }),
      {
        type: "settle",
        conversationId: CONVERSATION_ID,
        epoch: 2,
        runId: "run-2",
        outcome: "stopped",
      }
    );
    assert.equal(earlyStop.active?.visible, true);
    assert.equal(earlyStop.active?.timeline.status, "stopped");
  });

  it("tracks assistant ID separately from first nonempty text and preserves disclosure intent", () => {
    const run = createFence({
      metadataSeen: true,
      citationsSeen: true,
      effort: "balanced",
    });
    let state = chatThoughtsReducer(createChatThoughtsState(CONVERSATION_ID), {
      type: "reserve",
      conversationId: CONVERSATION_ID,
      epoch: 1,
      runId: "run-1",
    });
    state = chatThoughtsReducer(state, {
      type: "progress",
      conversationId: CONVERSATION_ID,
      epoch: 1,
      runId: "run-1",
      event: { type: "STEP_STARTED", stepName: "planning" },
    });

    assert.deepEqual(
      dispatchRunChunk(run, {
        type: "TEXT_MESSAGE_START",
        messageId: "assistant-1",
        role: "assistant",
      } as ChatStreamChunk),
      {
        type: "assistant-started",
        messageId: "assistant-1",
        balancedRunId: "run-1",
      }
    );
    state = chatThoughtsReducer(state, {
      type: "attach-assistant",
      conversationId: CONVERSATION_ID,
      epoch: 1,
      runId: "run-1",
      assistantMessageId: "assistant-1",
    });
    assert.equal(state.active?.hasTextContent, false);
    assert.equal(isThoughtsEntryExpanded(state.active!), true);

    // Empty delta must not set textContentSeen or collapse auto disclosure.
    assert.deepEqual(
      dispatchRunChunk(run, {
        type: "TEXT_MESSAGE_CONTENT",
        messageId: "assistant-1",
        delta: "",
      } as ChatStreamChunk),
      { type: "accepted" }
    );
    assert.equal(run.textContentSeen, undefined);

    assert.deepEqual(
      dispatchRunChunk(run, {
        type: "TEXT_MESSAGE_CONTENT",
        messageId: "assistant-1",
        delta: "Answer",
      } as ChatStreamChunk),
      { type: "text-content-seen", balancedRunId: "run-1" }
    );
    assert.equal(run.textContentSeen, true);

    state = chatThoughtsReducer(state, {
      type: "text-content",
      conversationId: CONVERSATION_ID,
      epoch: 1,
      runId: "run-1",
    });
    assert.equal(state.active?.disclosureIntent, "auto");
    assert.equal(isThoughtsEntryExpanded(state.active!), false);

    // Targeting by assistant message ID works while active and after reconciliation.
    state = chatThoughtsReducer(state, {
      type: "set-disclosure",
      open: true,
      target: { kind: "message", messageId: "assistant-1" },
    });
    assert.equal(state.active?.disclosureIntent, "manual-open");
    assert.equal(isThoughtsEntryExpanded(state.active!), true);

    state = chatThoughtsReducer(state, {
      type: "reconcile",
      conversationId: CONVERSATION_ID,
      epoch: 1,
      runId: "run-1",
      canonicalHistory: [{ id: "assistant-1", role: "assistant" }],
    });
    assert.equal(state.active, null);
    const retained = state.byMessageId.get("assistant-1");
    assert.ok(retained);
    assert.equal(retained.disclosureIntent, "manual-open");
    assert.equal(isThoughtsEntryExpanded(retained), true);

    state = chatThoughtsReducer(state, {
      type: "set-disclosure",
      target: { kind: "message", messageId: "assistant-1" },
      open: false,
    });
    assert.equal(
      state.byMessageId.get("assistant-1")?.disclosureIntent,
      "manual-closed"
    );
    assert.equal(
      chatThoughtsReducer(state, {
        type: "set-disclosure",
        target: { kind: "message", messageId: "assistant-1" },
        open: false,
      }),
      state
    );
  });

  it("retains manual-closed intent when first nonempty text arrives", () => {
    let state = chatThoughtsReducer(createChatThoughtsState(CONVERSATION_ID), {
      type: "reserve",
      conversationId: CONVERSATION_ID,
      epoch: 1,
      runId: "run-1",
    });
    state = chatThoughtsReducer(state, {
      type: "progress",
      conversationId: CONVERSATION_ID,
      epoch: 1,
      runId: "run-1",
      event: { type: "STEP_STARTED", stepName: "planning" },
    });
    state = chatThoughtsReducer(state, {
      type: "set-disclosure",
      open: false,
      target: { kind: "active", runId: "run-1" },
    });
    assert.equal(state.active?.disclosureIntent, "manual-closed");

    state = chatThoughtsReducer(state, {
      type: "text-content",
      conversationId: CONVERSATION_ID,
      epoch: 1,
      runId: "run-1",
    });
    assert.equal(state.active?.disclosureIntent, "manual-closed");
    assert.equal(isThoughtsEntryExpanded(state.active!), false);
  });

  it("ignores stale conversation, epoch, and run bindings", () => {
    const initial = chatThoughtsReducer(
      createChatThoughtsState(CONVERSATION_ID),
      {
        type: "reserve",
        conversationId: CONVERSATION_ID,
        epoch: 2,
        runId: "run-current",
      }
    );
    for (const bad of [
      { conversationId: OTHER_CONVERSATION_ID, epoch: 2, runId: "run-current" },
      { conversationId: CONVERSATION_ID, epoch: 1, runId: "run-current" },
      { conversationId: CONVERSATION_ID, epoch: 2, runId: "run-stale" },
    ]) {
      assert.equal(
        chatThoughtsReducer(initial, {
          type: "progress",
          ...bad,
          event: { type: "STEP_STARTED", stepName: "planning" },
        }),
        initial
      );
      assert.equal(
        chatThoughtsReducer(initial, {
          type: "attach-assistant",
          ...bad,
          assistantMessageId: "a-1",
        }),
        initial
      );
      assert.equal(
        chatThoughtsReducer(initial, { type: "text-content", ...bad }),
        initial
      );
      assert.equal(
        chatThoughtsReducer(initial, {
          type: "settle",
          ...bad,
          outcome: "error",
        }),
        initial
      );
      assert.equal(
        chatThoughtsReducer(initial, {
          type: "reconcile",
          ...bad,
          canonicalHistory: [{ id: "a-1", role: "assistant" }],
        }),
        initial
      );
    }
  });

  it("lets late RUN_ERROR override completed status and refuses positional attachment", () => {
    const failure: ChatFailure = {
      kind: "timeout",
      message: "The response timed out. Please try again.",
      reconcile: true,
    };
    let state = chatThoughtsReducer(createChatThoughtsState(CONVERSATION_ID), {
      type: "reserve",
      conversationId: CONVERSATION_ID,
      epoch: 1,
      runId: "run-1",
    });
    state = chatThoughtsReducer(state, {
      type: "progress",
      conversationId: CONVERSATION_ID,
      epoch: 1,
      runId: "run-1",
      event: { type: "STEP_STARTED", stepName: "planning" },
    });
    state = chatThoughtsReducer(state, {
      type: "attach-assistant",
      conversationId: CONVERSATION_ID,
      epoch: 1,
      runId: "run-1",
      assistantMessageId: "srv-1",
    });
    state = chatThoughtsReducer(state, {
      type: "settle",
      conversationId: CONVERSATION_ID,
      epoch: 1,
      runId: "run-1",
      outcome: "completed",
    });
    state = chatThoughtsReducer(state, {
      type: "settle",
      conversationId: CONVERSATION_ID,
      epoch: 1,
      runId: "run-1",
      outcome: "error",
      failure,
    });
    assert.equal(state.active?.timeline.status, "error");
    assert.equal(state.active?.failure, failure);
    assert.equal(
      chatThoughtsReducer(state, {
        type: "reconcile",
        conversationId: CONVERSATION_ID,
        epoch: 1,
        runId: "run-1",
        canonicalHistory: [{ id: "srv-1", role: "assistant" }],
      }),
      state
    );
    assert.equal(
      chatThoughtsReducer(state, {
        type: "clear-active",
        conversationId: CONVERSATION_ID,
      }).active,
      null
    );

    let completed = chatThoughtsReducer(
      createChatThoughtsState(CONVERSATION_ID),
      {
        type: "reserve",
        conversationId: CONVERSATION_ID,
        epoch: 2,
        runId: "run-2",
      }
    );
    completed = chatThoughtsReducer(completed, {
      type: "progress",
      conversationId: CONVERSATION_ID,
      epoch: 2,
      runId: "run-2",
      event: { type: "STEP_STARTED", stepName: "planning" },
    });
    completed = chatThoughtsReducer(completed, {
      type: "attach-assistant",
      conversationId: CONVERSATION_ID,
      epoch: 2,
      runId: "run-2",
      assistantMessageId: "expected-id",
    });
    const dropped = chatThoughtsReducer(completed, {
      type: "reconcile",
      conversationId: CONVERSATION_ID,
      epoch: 2,
      runId: "run-2",
      canonicalHistory: [
        { id: "expected-id", role: "user" },
        { id: "different-last-assistant", role: "assistant" },
      ],
    });
    assert.equal(dropped.active, null);
    assert.equal(dropped.byMessageId.size, 0);
  });

  it("plans busy guards, pre-reconcile settlement, and late post-reconcile overrides", () => {
    assert.equal(
      canSubmitTurn({
        syncBlocked: false,
        settlement: "idle",
        hasActiveRun: false,
        chatStatus: "ready",
      }),
      true
    );
    for (const blocked of [
      {
        syncBlocked: true,
        settlement: "idle",
        hasActiveRun: false,
        chatStatus: "ready",
      },
      {
        syncBlocked: false,
        settlement: "reconciling",
        hasActiveRun: false,
        chatStatus: "ready",
      },
      {
        syncBlocked: false,
        settlement: "stopping",
        hasActiveRun: false,
        chatStatus: "ready",
      },
      {
        syncBlocked: false,
        settlement: "idle",
        hasActiveRun: true,
        chatStatus: "ready",
      },
      {
        syncBlocked: false,
        settlement: "idle",
        hasActiveRun: false,
        chatStatus: "streaming",
      },
    ] as const) {
      assert.equal(canSubmitTurn(blocked), false);
    }

    const successPlan = planRunSettlement({
      terminal: { type: "finished" },
      stopRequested: false,
      runId: "run-1",
    });
    assert.equal(successPlan.shouldReconcile, true);
    assert.equal(successPlan.pendingSave, false);
    assert.equal(successPlan.discardProvisional, false);
    assert.equal(successPlan.phase, "reconciling");

    // Late RUN_ERROR landing while history fetch is in flight overrides finished.
    const lateErrorResult = planPostReconcileSettlement(
      successPlan,
      {
        terminal: { type: "error", code: "PERSISTENCE_ERROR" },
        stopRequested: false,
        runId: "run-1",
      },
      []
    );
    assert.equal(lateErrorResult.kind, "error");
    assert.equal(lateErrorResult.discardProvisional, true);
    assert.equal(lateErrorResult.failure.kind, "persistence");
    assert.ok(lateErrorResult.toastMessage);

    // Stop overrides finished and sets stopping phase.
    const stopPlan = planRunSettlement({
      terminal: { type: "finished" },
      stopRequested: true,
      runId: "run-1",
    });
    assert.equal(stopPlan.stopped, true);
    assert.equal(stopPlan.phase, "stopping");
    assert.equal(stopPlan.thoughtsOutcome, "stopped");
  });

  it("waits for the exact saved answer before resolving a save timeout", () => {
    const run = {
      terminal: { type: "error", code: "FINALIZATION_TIMEOUT" },
      stopRequested: false,
      assistantMessageId: "answer",
    } as const;
    const plan = planRunSettlement(run);
    assert.equal(plan.shouldReconcile, true);
    assert.equal(plan.pendingSave, true);
    assert.equal(plan.failure, null);
    assert.equal(plan.toastMessage, null);
    assert.equal(plan.thoughtsOutcome, undefined);

    const missing = planPostReconcileSettlement(plan, run, [
      { id: "older", role: "assistant" },
      { id: "answer", role: "user" },
    ]);
    assert.equal(missing.kind, "error");
    assert.equal(missing.failure.kind, "timeout");
    assert.match(missing.toastMessage ?? "", /before sending again/);

    const saved = planPostReconcileSettlement(plan, run, [
      { id: "answer", role: "assistant" },
    ]);
    assert.equal(saved.kind, "finished");
    assert.equal(saved.toastMessage, null);
  });

  it("suppresses redundant error toasts for inline Balanced errors and effort-unavailable 400s", () => {
    const fastPlan = planRunSettlement({
      terminal: { type: "error", code: "PROVIDER_ERROR" },
      stopRequested: false,
      runId: "run-fast",
    });
    assert.equal(fastPlan.toastMessage, fastPlan.failure?.message);

    // Pre-metadata Balanced failure has effort undefined -> keep toast.
    const preMetadataPlan = planRunSettlement({
      error: new TypeError("network"),
      stopRequested: false,
    });
    assert.equal(
      preMetadataPlan.toastMessage,
      preMetadataPlan.failure?.message
    );

    // Balanced run with valid metadata shows the error inline -> no duplicate toast.
    const balancedPlan = planRunSettlement({
      terminal: { type: "error", code: "PROVIDER_ERROR" },
      stopRequested: false,
      runId: "run-bal",
      effort: "balanced",
    });
    assert.equal(balancedPlan.toastMessage, null);
    assert.ok(balancedPlan.failure);

    const balancedLateError = planPostReconcileSettlement(
      planRunSettlement({
        terminal: { type: "finished" },
        stopRequested: false,
        runId: "run-bal",
        effort: "balanced",
      }),
      {
        terminal: { type: "error", code: "PERSISTENCE_ERROR" },
        stopRequested: false,
        runId: "run-bal",
        effort: "balanced",
      },
      []
    );
    assert.equal(balancedLateError.toastMessage, null);

    // HTTP 400 disabled Balanced shows inline recovery notice -> no toast, no reconcile.
    const disabledError = new ApiError({
      message: BALANCED_DISABLED_BACKEND_MESSAGE,
      status: 400,
      statusText: "Bad Request",
      data: {
        success: false,
        error: { message: BALANCED_DISABLED_BACKEND_MESSAGE },
      },
    });
    const disabledPlan = planRunSettlement({
      error: disabledError,
      stopRequested: false,
    });
    assert.equal(disabledPlan.failure?.kind, "effort-unavailable");
    assert.equal(disabledPlan.shouldReconcile, false);
    assert.equal(disabledPlan.toastMessage, null);
    assert.equal(
      shouldToastRunFailure(
        { effort: undefined },
        { kind: "validation", message: "bad", reconcile: false }
      ),
      true
    );
  });
});
