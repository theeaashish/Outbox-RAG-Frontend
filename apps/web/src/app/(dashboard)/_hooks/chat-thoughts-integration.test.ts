import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { ChatClient, type UIMessage } from "@tanstack/ai-client";
import {
  createAgUiChatConnection,
  mapBackendMessagesToUiMessages,
  mapUiMessagesToChatMessages,
  type AgUiRunFence,
  type ChatSource,
} from "@/features/chat";
import type { Message } from "@/features/conversations";
import {
  canSubmitTurn,
  dispatchRunChunk,
  dispatchRunCustomEvent,
  planPostReconcileSettlement,
  planRunSettlement,
} from "./chat-run";
import {
  chatThoughtsReducer,
  createChatThoughtsState,
  isThoughtsEntryExpanded,
  shouldSuppressEmptyAssistantPlaceholder,
  toThoughtsBinding,
  type ChatThoughtsState,
} from "./chat-thoughts-state";

const CONVERSATION_ID = "11111111-1111-4111-8111-111111111111";
const FIXTURES_DIR = resolve(
  import.meta.dirname,
  "../../../../tests/fixtures/balanced"
);

type WireEvent = { type: string; [key: string]: unknown };
type ActiveTestRun = AgUiRunFence & {
  stopRequested: boolean;
  error?: unknown;
  baseMessages: UIMessage[];
};

const deferred = <T>() => {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

const loadFixture = (name: string): WireEvent[] =>
  readFileSync(resolve(FIXTURES_DIR, name), "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as WireEvent);

const makeMessage = (
  id: string,
  role: Message["role"],
  content: string,
  createdAt = "2026-12-27T12:00:00.000Z"
): Message => ({
  id,
  role,
  content,
  created_at: createdAt,
  updated_at: createdAt,
  sources: [],
  feedback: null,
});

function encodeFrame(
  event: WireEvent,
  runId: string,
  assistantId?: string
): string {
  const frame: WireEvent =
    event.type === "RUN_STARTED" || event.type === "RUN_FINISHED"
      ? { ...event, threadId: CONVERSATION_ID, runId }
      : assistantId &&
          (event.type === "TEXT_MESSAGE_START" ||
            event.type === "TEXT_MESSAGE_CONTENT" ||
            event.type === "TEXT_MESSAGE_END")
        ? { ...event, messageId: assistantId }
        : event;
  return `data: ${JSON.stringify(frame)}\n\n`;
}

// Minimal driver connecting the real ChatClient + ag-ui-connection to the
// shared production dispatch/reducer/settlement helpers used by useChatComposer.
function createDriver(reconcileHistory: (turn: number) => Promise<Message[]>) {
  let state: ChatThoughtsState = createChatThoughtsState(CONVERSATION_ID);
  let epoch = 0;
  let activeRun: ActiveTestRun | null = null;
  let activeAssistantId: string | null = null;
  let activeSources: ChatSource[] = [];
  let settlement: "idle" | "stopping" | "reconciling" = "idle";
  let failureKind: string | null = null;
  let syncBlocked = false;
  let discardProvisional = false;
  let turnIndex = 0;
  let mounted = true;
  let messages: UIMessage[] = [];
  let baseMessages: UIMessage[] | undefined;

  const isCurrentRun = (run: ActiveTestRun) =>
    mounted &&
    activeRun?.conversationId === run.conversationId &&
    activeRun.epoch === run.epoch;

  const client = new ChatClient({
    threadId: CONVERSATION_ID,
    connection: createAgUiChatConnection(CONVERSATION_ID),
    onMessagesChange: (next) => {
      messages = next;
    },
    onChunk(chunk) {
      const run = activeRun;
      if (!run || !isCurrentRun(run)) return;
      const action = dispatchRunChunk(run, chunk);
      if (action.type === "assistant-started") {
        activeAssistantId = action.messageId;
        if (action.balancedRunId) {
          state = chatThoughtsReducer(state, {
            type: "attach-assistant",
            conversationId: run.conversationId,
            epoch: run.epoch,
            runId: action.balancedRunId,
            assistantMessageId: action.messageId,
          });
        }
      } else if (action.type === "text-content-seen") {
        state = chatThoughtsReducer(state, {
          type: "text-content",
          conversationId: run.conversationId,
          epoch: run.epoch,
          runId: action.balancedRunId,
        });
      } else if (action.type === "run-terminal") {
        state = chatThoughtsReducer(state, {
          type: "settle",
          ...toThoughtsBinding(run),
          outcome: action.outcome,
          ...(action.failure ? { failure: action.failure } : {}),
        });
      }
    },
    onCustomEvent(eventType, data) {
      const run = activeRun;
      if (!run || !isCurrentRun(run) || run.phase !== "active") return;
      const result = dispatchRunCustomEvent(run, eventType, data);
      if (result.type === "balanced.metadata") {
        state = chatThoughtsReducer(state, {
          type: "reserve",
          conversationId: run.conversationId,
          epoch: run.epoch,
          runId: result.runId,
        });
      } else if (result.type === "balanced.progress") {
        state = chatThoughtsReducer(state, {
          type: "progress",
          conversationId: run.conversationId,
          epoch: run.epoch,
          runId: result.runId,
          event: result.event,
        });
      } else if (
        result.type === "citations" ||
        result.type === "sources.final"
      ) {
        activeSources = result.sources;
      }
    },
    onError(error) {
      const run = activeRun;
      if (!run || !mounted || run.stopRequested) return;
      run.error = error;
    },
  });

  const send = async (
    text: string,
    body: Record<string, unknown> = { model: "test", effort: "balanced" }
  ) => {
    if (
      !canSubmitTurn({
        syncBlocked,
        settlement,
        hasActiveRun: Boolean(activeRun),
        chatStatus: "ready",
      })
    ) {
      return false;
    }
    const turn = turnIndex++;
    const run: ActiveTestRun = {
      conversationId: CONVERSATION_ID,
      epoch: ++epoch,
      phase: "awaiting-start",
      metadataSeen: false,
      citationsSeen: false,
      stopRequested: false,
      baseMessages: messages,
    };
    activeRun = run;
    state = chatThoughtsReducer(state, {
      type: "clear-active",
      conversationId: CONVERSATION_ID,
    });
    baseMessages = run.baseMessages;
    discardProvisional = false;
    activeSources = [];
    activeAssistantId = null;
    failureKind = null;

    try {
      await client.sendMessage(text, undefined, { body });
    } catch (error) {
      run.error = error;
    }
    if (!isCurrentRun(run)) return true;

    const plan = planRunSettlement(run);
    if (plan.failure) failureKind = plan.failure.kind;
    if (plan.thoughtsOutcome) {
      state = chatThoughtsReducer(state, {
        type: "settle",
        ...toThoughtsBinding(run),
        outcome: plan.thoughtsOutcome,
        ...(plan.failure ? { failure: plan.failure } : {}),
      });
    }
    if (!plan.shouldReconcile) {
      client.setMessagesManually(run.baseMessages);
      activeRun = null;
      activeAssistantId = null;
      activeSources = [];
      baseMessages = undefined;
      settlement = "idle";
      return true;
    }
    discardProvisional = plan.discardProvisional;
    settlement = plan.phase;

    try {
      const canonicalHistory = await reconcileHistory(turn);
      if (!isCurrentRun(run)) return true;
      const final = planPostReconcileSettlement(plan, run, canonicalHistory);
      discardProvisional = final.discardProvisional;
      if (final.kind === "finished") {
        state = chatThoughtsReducer(state, {
          type: "reconcile",
          ...toThoughtsBinding(run),
          canonicalHistory,
        });
      } else {
        if (final.failure) failureKind = final.failure.kind;
        state = chatThoughtsReducer(state, {
          type: "settle",
          ...toThoughtsBinding(run),
          outcome: final.kind,
          ...(final.failure ? { failure: final.failure } : {}),
        });
      }
      client.setMessagesManually(
        mapBackendMessagesToUiMessages(canonicalHistory)
      );
    } catch {
      if (!isCurrentRun(run)) return true;
      client.setMessagesManually(run.baseMessages);
      syncBlocked = true;
      failureKind = "transport";
      state = chatThoughtsReducer(state, {
        type: "settle",
        ...toThoughtsBinding(run),
        outcome: plan.stopped ? "stopped" : "error",
      });
    }
    activeRun = null;
    activeAssistantId = null;
    activeSources = [];
    baseMessages = undefined;
    settlement = "idle";
    return true;
  };

  return {
    send,
    cancel: () => {
      const run = activeRun;
      if (!run || !isCurrentRun(run) || run.phase !== "active") return;
      run.stopRequested = true;
      run.phase = "stopping";
      state = chatThoughtsReducer(state, {
        type: "settle",
        ...toThoughtsBinding(run),
        outcome: "stopped",
      });
      discardProvisional = true;
      settlement = "stopping";
      client.stop();
    },
    unmount: () => {
      mounted = false;
      epoch += 1;
      activeRun = null;
      client.stop();
      client.dispose();
    },
    dispatch: (action: Parameters<typeof chatThoughtsReducer>[1]) => {
      state = chatThoughtsReducer(state, action);
    },
    getState: () => state,
    getMessages: () => messages,
    getVisible: () =>
      mapUiMessagesToChatMessages(
        discardProvisional && baseMessages ? baseMessages : messages,
        CONVERSATION_ID,
        {
          committedMessageIds:
            baseMessages && new Set(baseMessages.map((m) => m.id)),
          savedMessages: new Map(),
          activeAssistantId,
          activeSources,
          suppressEmptyPlaceholder: shouldSuppressEmptyAssistantPlaceholder({
            settlement,
            hasFailure: failureKind !== null,
            activeThoughts: state.active,
          }),
        }
      ),
    getFailureKind: () => failureKind,
    isSyncBlocked: () => syncBlocked,
    getSettlement: () => settlement,
    dispose: () => client.dispose(),
  };
}

describe("Phase 3 real ChatClient integration", () => {
  it("sends canonical text-only history on the second POST and retains turn 1 timeline", async () => {
    const originalFetch = globalThis.fetch;
    const requests: Record<string, unknown>[] = [];
    const ordinary = loadFixture("ordinary-success.jsonl");
    const refined = loadFixture("refined-success.jsonl");
    const a1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const a2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

    const driver = createDriver(async (turn) =>
      turn === 0
        ? [makeMessage("u-1", "user", "Q1"), makeMessage(a1, "assistant", "A1")]
        : [
            makeMessage("u-1", "user", "Q1"),
            makeMessage(a1, "assistant", "A1"),
            makeMessage("u-2", "user", "Q2"),
            makeMessage(a2, "assistant", "A2"),
          ]
    );
    try {
      globalThis.fetch = async (_, init) => {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        requests.push(body);
        const events = requests.length === 1 ? ordinary : refined;
        const assistantId = requests.length === 1 ? a1 : a2;
        return new Response(
          events
            .map((e) => encodeFrame(e, String(body.runId), assistantId))
            .join(""),
          { headers: { "Content-Type": "text/event-stream" } }
        );
      };

      await driver.send("Q1");
      await driver.send("Q2");
      assert.equal(requests.length, 2);
      const sent = requests[1]?.messages as Array<{
        role: string;
        content: unknown;
      }>;
      assert.deepEqual(
        sent.map((m) => m.role),
        ["user", "assistant", "user"]
      );
      assert.equal(
        sent.every((m) => typeof m.content === "string"),
        true
      );
      assert.equal(JSON.stringify(sent).includes("search_sources"), false);
      assert.deepEqual(requests[1]?.forwardedProps, {
        model: "test",
        effort: "balanced",
      });
      assert.equal(requests[0]?.protocolVersion, "1.0");
      assert.equal(requests[1]?.protocolVersion, "1.0");
      assert.equal(driver.getState().active, null);
      assert.equal(driver.getState().byMessageId.size, 2);
      assert.ok(driver.getState().byMessageId.has(a1));
      assert.ok(driver.getState().byMessageId.has(a2));
    } finally {
      driver.dispose();
      globalThis.fetch = originalFetch;
    }
  });

  it("guards delayed reconciliation, preserves manual reopen, and drops stale unmount completion", async () => {
    const originalFetch = globalThis.fetch;
    const events = loadFixture("ordinary-success.jsonl");
    const a1 = "22222222-2222-4222-8222-222222222222";
    let gate = deferred<Message[]>();
    let started = deferred<void>();

    const driver = createDriver(() => {
      started.resolve();
      return gate.promise;
    });
    try {
      globalThis.fetch = async (_, init) => {
        const { runId } = JSON.parse(String(init?.body)) as { runId: string };
        return new Response(
          events.map((e) => encodeFrame(e, runId, a1)).join(""),
          { headers: { "Content-Type": "text/event-stream" } }
        );
      };

      const pending = driver.send("Q1");
      await started.promise;
      assert.equal(driver.getSettlement(), "reconciling");
      assert.equal(await driver.send("Blocked"), false);

      driver.dispatch({
        type: "set-disclosure",
        open: true,
        target: { kind: "message", messageId: a1 },
      });
      gate.resolve([
        makeMessage("u-1", "user", "Q1"),
        makeMessage(a1, "assistant", "Saved"),
      ]);
      await pending;

      const retained = driver.getState().byMessageId.get(a1);
      assert.ok(retained);
      assert.equal(retained.disclosureIntent, "manual-open");
      assert.equal(isThoughtsEntryExpanded(retained), true);

      gate = deferred<Message[]>();
      started = deferred<void>();
      const unmounted = createDriver(() => {
        started.resolve();
        return gate.promise;
      });
      const second = unmounted.send("Q2");
      await started.promise;
      unmounted.unmount();
      gate.resolve([
        makeMessage("u-2", "user", "Q2"),
        makeMessage(a1, "assistant", "Late"),
      ]);
      await second;
      assert.equal(unmounted.getState().byMessageId.size, 0);
    } finally {
      driver.dispose();
      globalThis.fetch = originalFetch;
    }
  });

  it("handles stop before and during text, failed refresh, timeout, missing ID, and late error", async () => {
    const originalFetch = globalThis.fetch;
    const ordinary = loadFixture("ordinary-success.jsonl");
    const timeoutEvents = loadFixture("finalization-timeout.jsonl");
    const preToken = loadFixture("pre-token-failure.jsonl");

    try {
      for (const stopBefore of [
        "TEXT_MESSAGE_START",
        "TEXT_MESSAGE_END",
      ] as const) {
        const encoder = new TextEncoder();
        const ready = deferred<void>();
        let streamCtrl!: ReadableStreamDefaultController<Uint8Array>;
        const driver = createDriver(async () => [
          makeMessage("u-1", "user", "Stop"),
        ]);
        globalThis.fetch = async (_, init) => {
          const { runId } = JSON.parse(String(init?.body)) as { runId: string };
          return new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                streamCtrl = controller;
                for (const event of ordinary) {
                  if (event.type === stopBefore) break;
                  controller.enqueue(encoder.encode(encodeFrame(event, runId)));
                }
                ready.resolve();
              },
            }),
            { headers: { "Content-Type": "text/event-stream" } }
          );
        };
        const p = driver.send("Stop");
        await ready.promise;
        for (let i = 0; i < 20 && !driver.getState().active?.visible; i += 1) {
          await new Promise((r) => setTimeout(r, 5));
        }
        driver.cancel();
        try {
          streamCtrl.close();
        } catch {
          // Aborted by stop().
        }
        await p;
        assert.equal(driver.getState().active?.timeline.status, "stopped");
        assert.equal(
          driver
            .getVisible()
            .some((m) => m.role === "assistant" && m.status === "streaming"),
          false
        );
        driver.dispose();
      }

      // Failed history refresh rolls back and blocks further sends.
      const syncFail = createDriver(async () => {
        throw new Error("offline");
      });
      globalThis.fetch = async (_, init) => {
        const { runId } = JSON.parse(String(init?.body)) as { runId: string };
        return new Response(
          ordinary.map((e) => encodeFrame(e, runId)).join(""),
          { headers: { "Content-Type": "text/event-stream" } }
        );
      };
      await syncFail.send("Q");
      assert.equal(syncFail.isSyncBlocked(), true);
      assert.equal(syncFail.getState().active?.timeline.status, "error");
      assert.equal(await syncFail.send("Blocked"), false);
      syncFail.dispose();

      // FINALIZATION_TIMEOUT with and without saved answer, no auto-resubmit.
      for (const saved of [true, false]) {
        let calls = 0;
        const timeoutDriver = createDriver(async () =>
          saved
            ? [
                makeMessage("u-1", "user", "Q"),
                makeMessage(
                  "22222222-2222-4222-8222-222222222222",
                  "assistant",
                  "A"
                ),
              ]
            : [makeMessage("u-1", "user", "Q")]
        );
        globalThis.fetch = async (_, init) => {
          calls += 1;
          const { runId } = JSON.parse(String(init?.body)) as { runId: string };
          return new Response(
            timeoutEvents.map((e) => encodeFrame(e, runId)).join(""),
            { headers: { "Content-Type": "text/event-stream" } }
          );
        };
        await timeoutDriver.send("Q");
        assert.equal(calls, 1);
        assert.equal(timeoutDriver.getFailureKind(), saved ? null : "timeout");
        const thoughts = timeoutDriver.getState();
        if (saved) {
          assert.equal(thoughts.active, null);
          assert.equal(
            thoughts.byMessageId.get("22222222-2222-4222-8222-222222222222")
              ?.timeline.status,
            "completed"
          );
        } else {
          assert.equal(thoughts.active?.timeline.status, "error");
          assert.equal(thoughts.byMessageId.size, 0);
        }
        assert.equal(
          timeoutDriver.getMessages().some((m) => m.role === "assistant"),
          saved
        );
        timeoutDriver.dispose();
      }

      // Mismatched assistant ID drops completed timeline instead of positional attach.
      const mismatch = createDriver(async () => [
        makeMessage("u-1", "user", "Q"),
        makeMessage("different-id", "assistant", "A"),
      ]);
      globalThis.fetch = async (_, init) => {
        const { runId } = JSON.parse(String(init?.body)) as { runId: string };
        return new Response(
          ordinary.map((e) => encodeFrame(e, runId)).join(""),
          { headers: { "Content-Type": "text/event-stream" } }
        );
      };
      await mismatch.send("Q");
      assert.equal(mismatch.getState().active, null);
      assert.equal(mismatch.getState().byMessageId.size, 0);
      mismatch.dispose();

      // Pre-token failure leaves failed timeline visible without empty dots.
      const preFail = createDriver(async () => []);
      globalThis.fetch = async (_, init) => {
        const { runId } = JSON.parse(String(init?.body)) as { runId: string };
        return new Response(
          preToken.map((e) => encodeFrame(e, runId)).join(""),
          { headers: { "Content-Type": "text/event-stream" } }
        );
      };
      await preFail.send("Q");
      assert.equal(preFail.getState().active?.timeline.status, "error");
      assert.equal(preFail.getState().active?.visible, true);
      assert.equal(preFail.getVisible().length, 0);
      preFail.dispose();

      // Late RUN_ERROR overrides RUN_FINISHED.
      const lateErr = createDriver(async () => [
        makeMessage("u-1", "user", "Q"),
        makeMessage("22222222-2222-4222-8222-222222222222", "assistant", "A"),
      ]);
      globalThis.fetch = async (_, init) => {
        const { runId } = JSON.parse(String(init?.body)) as { runId: string };
        return new Response(
          [
            ...ordinary,
            { type: "RUN_ERROR", code: "PERSISTENCE_ERROR", message: "late" },
          ]
            .map((e) => encodeFrame(e, runId))
            .join(""),
          { headers: { "Content-Type": "text/event-stream" } }
        );
      };
      await lateErr.send("Q");
      assert.equal(lateErr.getState().active?.timeline.status, "error");
      assert.equal(lateErr.getFailureKind(), "persistence");
      assert.equal(lateErr.getState().byMessageId.size, 0);
      lateErr.dispose();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("forwards effort with and without model and surfaces HTTP 400 disabled Balanced without resend", async () => {
    const originalFetch = globalThis.fetch;
    const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
    const ordinary = loadFixture("ordinary-success.jsonl");

    const driver = createDriver(async () => [
      makeMessage("u-1", "user", "Q"),
      makeMessage("22222222-2222-4222-8222-222222222222", "assistant", "A"),
    ]);
    try {
      globalThis.fetch = async (input, init) => {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        calls.push({ url: String(input), body });
        if (calls.length === 3) {
          return new Response(
            JSON.stringify({
              success: false,
              error: { message: "Balanced mode is not enabled yet" },
            }),
            {
              status: 400,
              statusText: "Bad Request",
              headers: { "Content-Type": "application/json" },
            }
          );
        }
        return new Response(
          ordinary.map((e) => encodeFrame(e, String(body.runId))).join(""),
          { headers: { "Content-Type": "text/event-stream" } }
        );
      };

      await driver.send("Fast", { effort: "fast" });
      await driver.send("Balanced", {
        effort: "balanced",
        model: "openai/gpt-oss-120b",
      });
      await driver.send("Rejected Balanced", { effort: "balanced" });

      assert.equal(calls.length, 3);
      for (const call of calls) {
        assert.match(
          call.url,
          new RegExp(
            `/api/v2/conversations/${CONVERSATION_ID}/messages/stream$`
          )
        );
        assert.equal(call.body.protocolVersion, "1.0");
      }
      assert.deepEqual(calls[0]?.body.forwardedProps, { effort: "fast" });
      assert.deepEqual(calls[1]?.body.forwardedProps, {
        effort: "balanced",
        model: "openai/gpt-oss-120b",
      });
      assert.deepEqual(calls[2]?.body.forwardedProps, { effort: "balanced" });
      assert.equal(driver.getFailureKind(), "effort-unavailable");
    } finally {
      driver.dispose();
      globalThis.fetch = originalFetch;
    }
  });
});
