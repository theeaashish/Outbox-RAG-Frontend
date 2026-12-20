import assert from "node:assert/strict";
import { it } from "node:test";
import { ChatClient } from "@tanstack/ai-client";
import { ApiError } from "@/lib/api";
import { createAgUiChatConnection } from "./ag-ui-connection";
import {
  observeCustomEvent,
  observeRunEvent,
  type AgUiRunFence,
} from "./ag-ui-protocol";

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
