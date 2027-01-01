import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { ChatClient, type AnyClientTool } from "@tanstack/ai-client";
import { ApiError } from "@/lib/api";
import { createAgUiChatConnection } from "./ag-ui-connection";
import {
  BALANCED_PROGRESS_EVENT_NAME,
  parseBalancedProgressCustomEvent,
} from "./ag-ui-progress";
import {
  classifyChatFailure,
  observeCustomEvent,
  observeRunEvent,
  type AgUiRunFence,
  type CustomEventResult,
} from "./ag-ui-protocol";
import {
  applyThoughtsProgressEvent,
  createThoughtsTimeline,
  settleThoughtsTimeline,
  type ThoughtsTimeline,
} from "./thoughts";

const threadId = "11111111-1111-4111-8111-111111111111";
const start = { type: "RUN_STARTED", protocolVersion: "1.0" };
const finish = { type: "RUN_FINISHED" };
const error = { type: "RUN_ERROR", code: "PROVIDER_ERROR", message: "Failed" };
const metadata = {
  type: "CUSTOM",
  name: "metadata",
  value: { conversationId: threadId, sourceCount: 0 },
};
const citations = { type: "CUSTOM", name: "citations", value: { sources: [] } };
const sources = { ...citations, name: "sources.final" };
const textStart = {
  type: "TEXT_MESSAGE_START",
  messageId: "a",
  role: "assistant",
};
const text = { type: "TEXT_MESSAGE_CONTENT", messageId: "a", delta: "Hello" };
const textEnd = { type: "TEXT_MESSAGE_END", messageId: "a" };
const answer = [start, metadata, citations, textStart, text, sources, textEnd];

async function observeStream(
  events: { type: string; [key: string]: unknown }[],
  stopping = false
) {
  const run: AgUiRunFence = {
    conversationId: threadId,
    epoch: 1,
    phase: stopping ? "stopping" : "awaiting-start",
    metadataSeen: false,
    citationsSeen: false,
  };
  const originalFetch = globalThis.fetch;
  const seen: string[] = [];
  const results: string[] = [];
  let request: RequestInit | undefined;
  const client = new ChatClient({
    threadId,
    connection: createAgUiChatConnection(threadId),
    onChunk(chunk) {
      seen.push(chunk.type);
      results.push(observeRunEvent(run, chunk));
    },
    onCustomEvent(name, data) {
      results.push(observeCustomEvent(run, name, data).type);
    },
  });
  try {
    globalThis.fetch = async (_, init) => {
      request = init;
      const { runId } = JSON.parse(String(init?.body));
      const frames = events.map((event) => {
        const frame =
          event.type === "RUN_STARTED" || event.type === "RUN_FINISHED"
            ? { threadId, runId, ...event }
            : event;
        return "data: " + JSON.stringify(frame) + "\n\n";
      });
      return new Response(frames.join(""), {
        headers: { "Content-Type": "text/event-stream" },
      });
    };
    await client.sendMessage("Hello", undefined, { body: { model: "test" } });
    return { run, results, seen, request };
  } finally {
    client.dispose();
    globalThis.fetch = originalFetch;
  }
}

it("keeps TanStack's request envelope and confirms a complete answer", async () => {
  const { run, request, results } = await observeStream([...answer, finish]);
  assert.equal(request?.method, "POST");
  assert.equal(request.credentials, "include");
  const body = JSON.parse(String(request.body));
  assert.equal(body.protocolVersion, "1.0");
  assert.equal(body.threadId, threadId);
  assert.ok(body.runId);
  assert.equal(body.runId, run.runId);
  assert.deepEqual(body.forwardedProps, { model: "test" });
  assert.equal(body.messages[0].content, "Hello");
  assert.ok(!results.includes("protocol-error"));
  assert.deepEqual(run.terminal, { type: "finished" });
});

it("rejects a complete response for another run before displaying text", async () => {
  const runId = "different-run";
  const { run, seen } = await observeStream([
    { ...start, runId },
    ...answer.slice(1),
    { ...finish, runId },
  ]);
  assert.deepEqual(run.terminal, { type: "error", code: "PROTOCOL_ERROR" });
  assert.ok(!seen.includes("TEXT_MESSAGE_CONTENT"));
});

it("never lets ChatClient synthesize success at an early EOF", async () => {
  for (const events of [[], [start, metadata, citations], answer]) {
    const { seen, run } = await observeStream(events);
    assert.ok(!seen.includes("RUN_FINISHED"));
    assert.deepEqual(run.terminal, { type: "error", code: "PROTOCOL_ERROR" });
  }
});

it("requires final sources and a matching text end before success", async () => {
  for (const incomplete of [
    answer.filter((e) => e !== sources),
    answer.filter((e) => e !== textEnd),
    answer.filter((e) => e !== textStart),
    [...answer.slice(0, -1), { ...textEnd, messageId: "wrong" }],
  ]) {
    const { results, run } = await observeStream([...incomplete, finish]);
    assert.ok(results.includes("protocol-error"));
    assert.notEqual(run.terminal?.type, "finished");
  }
});

it("rejects a non-lifecycle opener and malformed known custom events", async () => {
  assert.equal(
    (await observeStream([textStart, error])).results[0],
    "protocol-error"
  );
  const { results } = await observeStream([
    start,
    { ...metadata, value: {} },
    error,
  ]);
  assert.ok(results.includes("protocol-error"));
});

it("ignores unknown custom events within a run", async () => {
  const { results, run } = await observeStream([
    start,
    { type: "CUSTOM", name: "vendor.extra", value: {} },
    ...answer.slice(1),
    finish,
  ]);
  assert.ok(!results.includes("protocol-error"));
  assert.equal(run.terminal?.type, "finished");
});

it("preserves opening errors and lets a late error supersede success once", async () => {
  for (const events of [
    [error],
    [...answer, finish, error, { ...error, code: "OTHER" }],
  ]) {
    const { run } = await observeStream(events);
    assert.deepEqual(run.terminal, { type: "error", code: error.code });
  }
});

it("distinguishes server cancellation from failure and success", async () => {
  const { run, results } = await observeStream([
    start,
    { ...finish, outcome: { type: "cancelled" } },
  ]);
  assert.deepEqual(results, ["accepted", "accepted"]);
  assert.deepEqual(run.terminal, { type: "cancelled" });
});

it("ignores errors while stopping", async () => {
  const { run, results } = await observeStream([error], true);
  assert.deepEqual(results, ["ignored"]);
  assert.equal(run.terminal, undefined);
});

it("preserves HTTP status and nested API errors through ChatClient", async () => {
  const originalFetch = globalThis.fetch;
  let failure: Error | undefined;
  const client = new ChatClient({
    threadId,
    connection: createAgUiChatConnection(threadId),
    onError(error) {
      failure = error;
    },
  });
  try {
    globalThis.fetch = async () =>
      Response.json(
        {
          error: {
            code: "conversation_not_found",
            message: "Missing conversation",
          },
        },
        { status: 404 }
      );
    await client.sendMessage("Hello");
    assert.ok(failure instanceof ApiError);
    assert.equal(failure.status, 404);
    assert.equal(failure.code, "conversation_not_found");
    assert.equal(failure.message, "Missing conversation");
  } finally {
    client.dispose();
    globalThis.fetch = originalFetch;
  }
});

const BALANCED_FIXTURES_DIR = resolve(
  import.meta.dirname,
  "../../../tests/fixtures/balanced"
);

function loadBalancedFixture(
  filename: string
): { type: string; [key: string]: unknown }[] {
  const raw = readFileSync(resolve(BALANCED_FIXTURES_DIR, filename), "utf8");
  return raw
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

async function replayFixture(
  events: { type: string; [key: string]: unknown }[],
  options?: { tools?: AnyClientTool[]; preserveEventIds?: boolean }
) {
  const run: AgUiRunFence = {
    conversationId: threadId,
    epoch: 1,
    phase: "awaiting-start",
    metadataSeen: false,
    citationsSeen: false,
  };
  const originalFetch = globalThis.fetch;
  const seenChunks: string[] = [];
  const runResults: string[] = [];
  const customResults: CustomEventResult[] = [];
  const customEvents: string[] = [];
  const callbackOrder: string[] = [];
  const progressRunIds: string[] = [];
  const progressEvents: ReturnType<typeof parseBalancedProgressCustomEvent>[] =
    [];
  const timelineSnapshots: ThoughtsTimeline[] = [];
  let timeline: ThoughtsTimeline | undefined;
  let fetchCalls = 0;
  let requestBody: Record<string, unknown> | undefined;
  let clientError: Error | undefined;

  const client = new ChatClient({
    threadId,
    connection: createAgUiChatConnection(threadId),
    ...(options?.tools ? { tools: options.tools } : {}),
    onChunk(chunk) {
      seenChunks.push(chunk.type);
      if (chunk.type !== "CUSTOM") callbackOrder.push(chunk.type);
      const result = observeRunEvent(run, chunk);
      runResults.push(result);
      if (timeline) {
        if (chunk.type === "RUN_FINISHED") {
          timeline = settleThoughtsTimeline(
            timeline,
            run.terminal?.type === "cancelled" ? "stopped" : "completed"
          );
        } else if (chunk.type === "RUN_ERROR") {
          timeline = settleThoughtsTimeline(timeline, "error");
        }
      }
    },
    onCustomEvent(name, data) {
      customEvents.push(name);
      callbackOrder.push(`CUSTOM:${name}`);
      if (name === BALANCED_PROGRESS_EVENT_NAME) {
        const parsed = parseBalancedProgressCustomEvent(name, data);
        progressEvents.push(parsed);
        if (parsed) {
          progressRunIds.push(parsed.runId);
          timeline ??= createThoughtsTimeline(parsed.runId);
          timeline = applyThoughtsProgressEvent(timeline, parsed.event);
          timelineSnapshots.push(timeline);
        }
        return;
      }
      customResults.push(observeCustomEvent(run, name, data));
    },
    onError(err) {
      clientError = err;
    },
  });

  try {
    globalThis.fetch = async (_, init) => {
      fetchCalls += 1;
      const parsed = JSON.parse(String(init?.body)) as Record<string, unknown>;
      requestBody = parsed;
      const runId = String(parsed.runId);
      const frames = events.map((event) => {
        let frame = event;
        if (
          !options?.preserveEventIds &&
          (event.type === "RUN_STARTED" || event.type === "RUN_FINISHED")
        ) {
          frame = { ...event, threadId, runId };
        } else if (
          !options?.preserveEventIds &&
          event.type === "CUSTOM" &&
          event.name === "metadata" &&
          typeof event.value === "object" &&
          event.value !== null
        ) {
          frame = {
            ...event,
            value: {
              ...(event.value as Record<string, unknown>),
              conversationId: threadId,
            },
          };
        }
        return `data: ${JSON.stringify(frame)}\n\n`;
      });
      return new Response(frames.join(""), {
        headers: { "Content-Type": "text/event-stream" },
      });
    };
    await client.sendMessage("How do order retries and partial refunds work?");
    return {
      run,
      requestBody,
      fetchCalls,
      seenChunks,
      runResults,
      customEvents,
      customResults,
      callbackOrder,
      progressEvents,
      progressRunIds,
      timeline,
      timelineSnapshots,
      messages: client.getMessages(),
      clientError,
    };
  } finally {
    client.dispose();
    globalThis.fetch = originalFetch;
  }
}

function assertTextOnlyMessages(
  messages: ReturnType<ChatClient["getMessages"]>,
  options?: { requireParts?: boolean }
) {
  for (const message of messages) {
    assert.ok(message.role === "user" || message.role === "assistant");
    if (options?.requireParts ?? true) {
      assert.ok(message.parts.length > 0);
    }
    for (const part of message.parts) {
      assert.equal(part.type, "text");
    }
  }
}

describe("Balanced sanitized fixture replay through ChatClient", () => {
  const successCases = [
    {
      file: "ordinary-success.jsonl",
      expectedSources: 2,
      expectedSteps: ["planning", "retrieving", "synthesizing"],
      expectedSearchStatuses: ["ok", "ok"],
    },
    {
      file: "refined-success.jsonl",
      expectedSources: 2,
      expectedSteps: [
        "planning",
        "retrieving",
        "refining",
        "retrieving",
        "synthesizing",
      ],
      expectedSearchStatuses: ["ok", "ok"],
    },
    {
      file: "degraded-retrieval.jsonl",
      expectedSources: 1,
      expectedSteps: ["planning", "retrieving", "synthesizing"],
      expectedSearchStatuses: ["ok", "error"],
    },
  ];

  for (const {
    file,
    expectedSources,
    expectedSteps,
    expectedSearchStatuses,
  } of successCases) {
    it(`replays ${file} to finished with isolated progress and text-only messages`, async () => {
      let toolExecuteCalls = 0;
      const searchTool: AnyClientTool = {
        name: "search_sources",
        description: "Server search tool stub",
        __toolSide: "client",
        inputSchema: undefined,
        outputSchema: undefined,
        approvalSchema: undefined,
        execute: async () => {
          toolExecuteCalls += 1;
          return { unexpected: true };
        },
      };
      const result = await replayFixture(loadBalancedFixture(file), {
        tools: [searchTool],
      });
      assert.equal(result.clientError, undefined);
      assert.equal(result.fetchCalls, 1);
      assert.equal(toolExecuteCalls, 0);
      assert.equal(result.requestBody?.protocolVersion, "1.0");
      assert.equal(result.requestBody?.threadId, threadId);
      assert.equal(result.run.runId, result.requestBody?.runId);
      assert.equal(result.run.effort, "balanced");
      assert.equal(result.run.sourceCount, undefined);
      assert.equal(result.run.metadataSeen, true);
      assert.equal(result.run.citationsSeen, true);
      assert.equal(result.run.sourcesFinalSeen, true);
      assert.equal(result.run.textEnded, true);
      assert.equal(
        result.run.assistantMessageId,
        "22222222-2222-4222-8222-222222222222"
      );
      assert.deepEqual(result.run.terminal, { type: "finished" });
      assert.ok(!result.runResults.includes("protocol-error"));
      assert.ok(!result.customResults.some((r) => r.type === "protocol-error"));

      // Messages remain strictly text-only with the server assistant ID.
      assertTextOnlyMessages(result.messages);
      const assistantMessage = result.messages.find(
        (m) => m.role === "assistant"
      );
      assert.equal(
        assistantMessage?.id,
        "22222222-2222-4222-8222-222222222222"
      );

      // Every emitted progress event carried the originating runId and stayed in order.
      assert.ok(result.progressEvents.length > 0);
      assert.ok(result.progressEvents.every(Boolean));
      assert.ok(result.progressRunIds.every((id) => id === result.run.runId));
      assert.ok(
        result.callbackOrder.indexOf("CUSTOM:metadata") <
          result.callbackOrder.indexOf(`CUSTOM:${BALANCED_PROGRESS_EVENT_NAME}`)
      );
      assert.ok(
        result.callbackOrder.indexOf(`CUSTOM:${BALANCED_PROGRESS_EVENT_NAME}`) <
          result.callbackOrder.indexOf("CUSTOM:citations")
      );
      assert.ok(
        result.callbackOrder.indexOf("CUSTOM:citations") <
          result.callbackOrder.indexOf("TEXT_MESSAGE_START")
      );

      // Timeline captured steps, distinct retrieval passes, and settled cleanly.
      assert.equal(result.timeline?.status, "completed");
      assert.deepEqual(
        result.timeline?.steps.map((s) => s.name),
        expectedSteps
      );
      const searchItems =
        result.timeline?.steps.flatMap((s) =>
          s.items.filter((i) => i.kind === "search")
        ) ?? [];
      assert.deepEqual(
        searchItems.map((s) => s.status),
        expectedSearchStatuses
      );

      const citationsEvent = result.customResults.find(
        (r): r is Extract<CustomEventResult, { type: "citations" }> =>
          r.type === "citations"
      );
      const finalEvent = result.customResults.find(
        (r): r is Extract<CustomEventResult, { type: "sources.final" }> =>
          r.type === "sources.final"
      );
      assert.equal(citationsEvent?.sources.length, expectedSources);
      assert.equal(finalEvent?.sources.length, expectedSources);
      assert.ok(finalEvent?.sources.every((s) => s.is_cited === true));
    });
  }

  it("replays pre-token-failure.jsonl to PROVIDER_ERROR without protocol errors", async () => {
    const result = await replayFixture(
      loadBalancedFixture("pre-token-failure.jsonl")
    );
    assert.equal(result.fetchCalls, 1);
    assert.equal(result.run.effort, "balanced");
    assert.equal(result.run.sourceCount, undefined);
    assert.equal(result.run.citationsSeen, false);
    assert.equal(result.run.assistantMessageId, undefined);
    assert.equal(result.run.sourcesFinalSeen, undefined);
    assert.deepEqual(result.run.terminal, {
      type: "error",
      code: "PROVIDER_ERROR",
    });
    assert.equal(result.timeline?.status, "error");
    assert.deepEqual(
      result.timeline?.steps.map((s) => s.name),
      ["planning", "retrieving"]
    );
    assertTextOnlyMessages(result.messages, { requireParts: false });
    const assistantMessage = result.messages.find(
      (m) => m.role === "assistant"
    );
    assert.deepEqual(assistantMessage?.parts ?? [], []);
    assert.ok(!result.runResults.includes("protocol-error"));
    assert.ok(!result.customResults.some((r) => r.type === "protocol-error"));
  });

  it("replays abbreviated generation-timeout.jsonl to TOTAL_TIMEOUT without protocol errors", async () => {
    const result = await replayFixture(
      loadBalancedFixture("generation-timeout.jsonl")
    );
    assert.equal(result.fetchCalls, 1);
    assert.equal(result.run.effort, "balanced");
    assert.equal(result.run.citationsSeen, false);
    assert.equal(result.run.assistantMessageId, undefined);
    assert.deepEqual(result.run.terminal, {
      type: "error",
      code: "TOTAL_TIMEOUT",
    });
    assert.equal(result.timeline?.status, "error");
    const searchItem = result.timeline?.steps[0]?.items[0];
    assert.equal(searchItem?.kind, "search");
    if (searchItem?.kind === "search") {
      assert.equal(searchItem.status, "error");
      assert.equal(searchItem.errorCode, "search_unavailable");
    }
    assertTextOnlyMessages(result.messages, { requireParts: false });
    assert.ok(!result.runResults.includes("protocol-error"));
    assert.ok(!result.customResults.some((r) => r.type === "protocol-error"));
  });

  it("replays abbreviated finalization-timeout.jsonl after text end without sources.final", async () => {
    const result = await replayFixture(
      loadBalancedFixture("finalization-timeout.jsonl")
    );
    assert.equal(result.fetchCalls, 1);
    assert.equal(result.run.effort, "balanced");
    assert.equal(result.run.citationsSeen, true);
    assert.equal(result.run.textEnded, true);
    assert.equal(result.run.sourcesFinalSeen, undefined);
    assert.deepEqual(result.run.terminal, {
      type: "error",
      code: "FINALIZATION_TIMEOUT",
    });
    assert.equal(result.timeline?.status, "error");
    assert.deepEqual(
      result.timeline?.steps.map((s) => s.name),
      ["synthesizing"]
    );
    assertTextOnlyMessages(result.messages);
    assert.ok(!result.runResults.includes("protocol-error"));
    assert.ok(!result.customResults.some((r) => r.type === "protocol-error"));

    const failure = classifyChatFailure({
      code: "FINALIZATION_TIMEOUT",
      streamStarted: Boolean(result.run.runId),
    });
    assert.equal(failure.kind, "timeout");
    assert.equal(failure.reconcile, true);
  });

  it("accepts empty and populated citation batches for Balanced metadata", async () => {
    const balancedMetadata = {
      type: "CUSTOM",
      name: "metadata",
      value: { conversationId: threadId, effort: "balanced" },
    };
    const empty = await observeStream([
      start,
      balancedMetadata,
      citations,
      textStart,
      text,
      sources,
      textEnd,
      finish,
    ]);
    assert.equal(empty.run.effort, "balanced");
    assert.equal(empty.run.sourceCount, undefined);
    assert.deepEqual(empty.run.terminal, { type: "finished" });
    assert.ok(!empty.results.includes("protocol-error"));

    const populatedSource = {
      citation: 1,
      document_id: "33333333-3333-4333-8333-333333333331",
      document_name: "orders_api.md",
      chunk_index: 0,
      score: 0.84,
    };
    const populated = await observeStream([
      start,
      balancedMetadata,
      {
        type: "CUSTOM",
        name: "citations",
        value: { sources: [populatedSource] },
      },
      textStart,
      text,
      {
        type: "CUSTOM",
        name: "sources.final",
        value: {
          sources: [{ ...populatedSource, is_cited: true }],
        },
      },
      textEnd,
      finish,
    ]);
    assert.equal(populated.run.effort, "balanced");
    assert.equal(populated.run.sourceCount, undefined);
    assert.deepEqual(populated.run.terminal, { type: "finished" });
    assert.ok(!populated.results.includes("protocol-error"));
  });

  it("rejects out-of-order sources.final sequences through ChatClient", async () => {
    const emptyDelta = {
      type: "TEXT_MESSAGE_CONTENT",
      messageId: "a",
      delta: "",
    };
    const invalidFinalSequences = [
      // sources.final before text start
      [start, metadata, citations, sources, textStart, text, textEnd, finish],
      // sources.final before any content delta
      [start, metadata, citations, textStart, sources, text, textEnd, finish],
      // sources.final after only an empty content delta
      [
        start,
        metadata,
        citations,
        textStart,
        emptyDelta,
        sources,
        text,
        textEnd,
        finish,
      ],
      // sources.final after text end
      [start, metadata, citations, textStart, text, textEnd, sources, finish],
    ];

    for (const seq of invalidFinalSequences) {
      const { results, run } = await observeStream(seq);
      assert.ok(results.includes("protocol-error"));
      assert.notEqual(run.terminal?.type, "finished");
    }

    // Content after sources.final is rejected (caller stops the run on protocol-error).
    const lateContent = await observeStream([
      start,
      metadata,
      citations,
      textStart,
      text,
      sources,
      text,
      textEnd,
      finish,
    ]);
    assert.equal(
      lateContent.results[lateContent.results.indexOf("sources.final") + 1],
      "protocol-error"
    );
  });

  it("handles split deltas, END vs RESULT intermediate state, skipped refinement, and zero-match search", async () => {
    const balancedMetadata = {
      type: "CUSTOM",
      name: "metadata",
      value: { conversationId: threadId, effort: "balanced" },
    };
    const result = await replayFixture([
      start,
      balancedMetadata,
      { type: "STEP_STARTED", stepName: "planning" },
      { type: "REASONING_START", messageId: "span-1" },
      {
        type: "REASONING_MESSAGE_START",
        messageId: "rm-1",
        role: "reasoning",
      },
      {
        type: "REASONING_MESSAGE_CONTENT",
        messageId: "rm-1",
        delta: "Searching ",
      },
      {
        type: "REASONING_MESSAGE_CONTENT",
        messageId: "rm-1",
        delta: "the project docs.",
      },
      { type: "REASONING_MESSAGE_END", messageId: "rm-1" },
      { type: "REASONING_END", messageId: "span-1" },
      { type: "STEP_FINISHED", stepName: "planning" },
      { type: "STEP_STARTED", stepName: "retrieving" },
      {
        type: "TOOL_CALL_START",
        toolCallId: "tc-split",
        toolCallName: "search_sources",
        parentMessageId: "a",
      },
      { type: "TOOL_CALL_ARGS", toolCallId: "tc-split", delta: '{"que' },
      {
        type: "TOOL_CALL_ARGS",
        toolCallId: "tc-split",
        delta: 'ry":"order retries","limit":4}',
      },
      { type: "TOOL_CALL_END", toolCallId: "tc-split" },
      {
        type: "TOOL_CALL_RESULT",
        messageId: "tr-split",
        toolCallId: "tc-split",
        role: "tool",
        content: '{"status":"ok","matches":0,"documents":[]}',
      },
      { type: "STEP_FINISHED", stepName: "retrieving" },
      { type: "STEP_STARTED", stepName: "refining" },
      { type: "REASONING_START", messageId: "span-2" },
      {
        type: "REASONING_MESSAGE_START",
        messageId: "rm-2",
        role: "reasoning",
      },
      {
        type: "REASONING_MESSAGE_CONTENT",
        messageId: "rm-2",
        delta: "No follow-up search needed.",
      },
      { type: "REASONING_MESSAGE_END", messageId: "rm-2" },
      { type: "REASONING_END", messageId: "span-2" },
      { type: "STEP_FINISHED", stepName: "refining" },
      citations,
      { type: "STEP_STARTED", stepName: "synthesizing" },
      textStart,
      text,
      { type: "STEP_FINISHED", stepName: "synthesizing" },
      sources,
      textEnd,
      finish,
    ]);

    assert.equal(result.fetchCalls, 1);
    assert.deepEqual(result.run.terminal, { type: "finished" });
    assertTextOnlyMessages(result.messages);

    // Check intermediate snapshot right after TOOL_CALL_END, before TOOL_CALL_RESULT.
    const endIndex = result.progressEvents.findIndex(
      (e) => e?.event.type === "TOOL_CALL_END"
    );
    assert.ok(endIndex > 0);
    const snapshotAfterEnd = result.timelineSnapshots[endIndex];
    const searchAfterEnd = snapshotAfterEnd?.steps[1]?.items[0];
    assert.equal(searchAfterEnd?.kind, "search");
    if (searchAfterEnd?.kind === "search") {
      assert.equal(searchAfterEnd.argsClosed, true);
      assert.equal(searchAfterEnd.query, "order retries");
      assert.equal(searchAfterEnd.status, "running");
      assert.equal(searchAfterEnd.matches, undefined);
      assert.deepEqual(searchAfterEnd.documents, []);
    }

    // Final timeline includes skipped refinement and zero-match search.
    assert.deepEqual(
      result.timeline?.steps.map((s) => s.name),
      ["planning", "retrieving", "refining", "synthesizing"]
    );
    const summary = result.timeline?.steps[0]?.items[0];
    assert.equal(summary?.kind, "summary");
    if (summary?.kind === "summary") {
      assert.equal(summary.text, "Searching the project docs.");
    }
    const finalSearch = result.timeline?.steps[1]?.items[0];
    assert.equal(finalSearch?.kind, "search");
    if (finalSearch?.kind === "search") {
      assert.equal(finalSearch.status, "ok");
      assert.equal(finalSearch.matches, 0);
      assert.deepEqual(finalSearch.documents, []);
    }
  });

  it("drops injected private events and malformed, deprecated, or non-Balanced progress without aborting the answer", async () => {
    const balancedMetadata = {
      type: "CUSTOM",
      name: "metadata",
      value: { conversationId: threadId, effort: "balanced" },
    };
    const balancedWithNoise = await replayFixture([
      start,
      // Progress before metadata must be dropped.
      { type: "STEP_STARTED", stepName: "planning" },
      balancedMetadata,
      // Injected private custom event must be dropped.
      {
        type: "CUSTOM",
        name: BALANCED_PROGRESS_EVENT_NAME,
        value: {
          runId: "spoofed",
          event: { type: "STEP_STARTED", stepName: "planning" },
        },
      },
      // Malformed and deprecated/alternate progress chunks must be dropped safely.
      { type: "STEP_STARTED", stepName: "unknown_step" },
      { type: "THINKING_START", title: "hidden" },
      { type: "THINKING_TEXT_MESSAGE_START" },
      { type: "THINKING_TEXT_MESSAGE_CONTENT", delta: "secret reasoning" },
      { type: "THINKING_TEXT_MESSAGE_END" },
      { type: "THINKING_END" },
      { type: "REASONING_MESSAGE_CHUNK", messageId: "rc", delta: "alt chunk" },
      {
        type: "REASONING_ENCRYPTED_VALUE",
        subtype: "message",
        entityId: "enc",
        encryptedValue: "ciphertext",
      },
      {
        type: "TOOL_CALL_CHUNK",
        toolCallId: "tcc",
        toolCallName: "search_sources",
        delta: "{}",
      },
      {
        type: "ACTIVITY_SNAPSHOT",
        messageId: "act",
        activityType: "progress",
        content: { secret: true },
      },
      {
        type: "ACTIVITY_DELTA",
        messageId: "act",
        activityType: "progress",
        patch: [],
      },
      { type: "STEP_FUTURE", stepName: "planning" },
      { type: "REASONING_FUTURE", messageId: "rf" },
      { type: "TOOL_CALL_FUTURE", toolCallId: "tf" },
      { type: "TOOL_FUTURE", toolCallId: "tf2" },
      { type: "THINKING_FUTURE", title: "future" },
      { type: "ACTIVITY_FUTURE", activityType: "future" },
      {
        type: "TOOL_CALL_START",
        toolCallId: "bad-tool",
        toolCallName: "delete_database",
        parentMessageId: "a",
      },
      {
        type: "TOOL_CALL_RESULT",
        messageId: "bad-result",
        toolCallId: "bad-tool",
        role: "tool",
        content: "not-json-secret-payload",
      },
      // Valid progress alongside the noise still delivers.
      { type: "STEP_STARTED", stepName: "planning" },
      { type: "STEP_FINISHED", stepName: "planning" },
      citations,
      textStart,
      text,
      sources,
      textEnd,
      finish,
      // Progress after RUN_FINISHED must be dropped.
      { type: "STEP_STARTED", stepName: "synthesizing" },
    ]);

    assert.equal(balancedWithNoise.fetchCalls, 1);
    assert.deepEqual(balancedWithNoise.run.terminal, { type: "finished" });
    assert.ok(!balancedWithNoise.runResults.includes("protocol-error"));
    assert.ok(
      !balancedWithNoise.customResults.some((r) => r.type === "protocol-error")
    );
    assertTextOnlyMessages(balancedWithNoise.messages);
    assert.equal(balancedWithNoise.progressEvents.length, 2);
    assert.deepEqual(
      balancedWithNoise.timeline?.steps.map((s) => s.name),
      ["planning"]
    );
    const serializedTimeline = JSON.stringify(balancedWithNoise.timeline);
    assert.ok(!serializedTimeline.includes("ciphertext"));
    assert.ok(!serializedTimeline.includes("secret reasoning"));
    assert.ok(!serializedTimeline.includes("not-json-secret-payload"));
    assert.ok(!serializedTimeline.includes("delete_database"));
    assert.ok(!serializedTimeline.includes("spoofed"));

    // Fast / casual metadata (sourceCount) must block all progress events.
    const fastWithProgress = await replayFixture([
      start,
      metadata,
      { type: "STEP_STARTED", stepName: "planning" },
      {
        type: "TOOL_CALL_START",
        toolCallId: "fast-tc",
        toolCallName: "search_sources",
        parentMessageId: "a",
      },
      {
        type: "TOOL_CALL_ARGS",
        toolCallId: "fast-tc",
        delta: '{"query":"ignored"}',
      },
      { type: "TOOL_CALL_END", toolCallId: "fast-tc" },
      { type: "STEP_FINISHED", stepName: "planning" },
      citations,
      textStart,
      text,
      sources,
      textEnd,
      finish,
    ]);

    assert.deepEqual(fastWithProgress.run.terminal, { type: "finished" });
    assert.equal(fastWithProgress.progressEvents.length, 0);
    assert.equal(fastWithProgress.timeline, undefined);
    assert.equal(
      fastWithProgress.customEvents.includes(BALANCED_PROGRESS_EVENT_NAME),
      false
    );
    assertTextOnlyMessages(fastWithProgress.messages);
  });

  it("blocks progress when metadata is hybrid or RUN_STARTED mismatches threadId", async () => {
    const hybrid = await replayFixture([
      start,
      {
        type: "CUSTOM",
        name: "metadata",
        value: { conversationId: threadId, effort: "balanced", sourceCount: 0 },
      },
      { type: "STEP_STARTED", stepName: "planning" },
      error,
    ]);
    assert.equal(hybrid.progressEvents.length, 0);
    assert.ok(hybrid.customResults.some((r) => r.type === "protocol-error"));

    const wrongThread = await replayFixture(
      [
        {
          type: "RUN_STARTED",
          protocolVersion: "1.0",
          threadId: "99999999-9999-4999-8999-999999999999",
          runId: "run-wrong-thread",
        },
        {
          type: "CUSTOM",
          name: "metadata",
          value: { conversationId: threadId, effort: "balanced" },
        },
        { type: "STEP_STARTED", stepName: "planning" },
        error,
      ],
      { preserveEventIds: true }
    );
    assert.equal(wrongThread.progressEvents.length, 0);
    assert.deepEqual(wrongThread.run.terminal, {
      type: "error",
      code: "PROTOCOL_ERROR",
    });
  });
});
