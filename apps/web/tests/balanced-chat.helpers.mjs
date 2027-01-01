/* global document, window */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const TESTS_DIR = dirname(fileURLToPath(import.meta.url));
const WEB_DIR = resolve(TESTS_DIR, "..");
const FIXTURES_DIR = resolve(TESTS_DIR, "fixtures/balanced");

export const PLACEHOLDER_ASSISTANT_ID = "22222222-2222-4222-8222-222222222222";

export const IDS = {
  project: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  kb: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  conversation: "11111111-1111-4111-8111-111111111111",
  refinedConversation: "11111111-1111-4111-8111-111111111112",
  degradedConversation: "11111111-1111-4111-8111-111111111113",
  failureConversation: "11111111-1111-4111-8111-111111111114",
  timeoutConversation: "11111111-1111-4111-8111-111111111115",
  stopConversation: "11111111-1111-4111-8111-111111111116",
  disabledErrorConversation: "11111111-1111-4111-8111-111111111117",
  createdConversation: "11111111-1111-4111-8111-111111111118",
  fastConversation: "11111111-1111-4111-8111-111111111119",
  userMsg1: "44444444-4444-4444-8444-444444444401",
  userMsg2: "44444444-4444-4444-8444-444444444402",
  assistantMsg1: "22222222-2222-4222-8222-222222222201",
  assistantMsg2: "22222222-2222-4222-8222-222222222202",
  assistantMsg3: "22222222-2222-4222-8222-222222222203",
  assistantMsgCreated: "22222222-2222-4222-8222-222222222204",
  assistantMsgRetry: "22222222-2222-4222-8222-222222222205",
  doc1: "33333333-3333-4333-8333-333333333331",
  doc2: "33333333-3333-4333-8333-333333333332",
};

export const MODELS_RESPONSE = {
  default_model: "model-alpha",
  models: [
    {
      id: "model-alpha",
      name: "Alpha Model",
      provider: "openai",
      is_default: true,
    },
    {
      id: "model-beta",
      name: "Beta Model",
      provider: "anthropic",
      is_default: false,
    },
  ],
};

export const BALANCED_DISABLED_BODY = {
  error: {
    message: "Balanced mode is not enabled yet",
  },
};

export const ORDINARY_ANSWER =
  "Idempotency keys last 24 hours [1]. Partial refunds over 500 USD need approval [2].";

export const DEGRADED_ANSWER =
  "Idempotency keys last 24 hours [1]. Refund rules could not be retrieved.";

export const SINGLE_DOC_SOURCES = [
  savedSource({
    citation: 1,
    documentId: IDS.doc1,
    documentName: "orders_api.md",
    chunkIndex: 0,
    score: 0.84,
  }),
];

export const TWO_DOC_SOURCES = [
  ...SINGLE_DOC_SOURCES,
  savedSource({
    citation: 2,
    documentId: IDS.doc2,
    documentName: "payments.md",
    chunkIndex: 1,
    score: 0.71,
  }),
];

export function loadBalancedFixture(fixtureName, { assistantMessageId } = {}) {
  const raw = readFileSync(
    resolve(FIXTURES_DIR, `${fixtureName}.jsonl`),
    "utf8"
  );
  return raw
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line) => {
      const event = JSON.parse(line);
      if (!assistantMessageId) return event;
      const rewritten = { ...event };
      if (rewritten.parentMessageId === PLACEHOLDER_ASSISTANT_ID) {
        rewritten.parentMessageId = assistantMessageId;
      }
      if (
        (rewritten.type === "TEXT_MESSAGE_START" ||
          rewritten.type === "TEXT_MESSAGE_CONTENT" ||
          rewritten.type === "TEXT_MESSAGE_END") &&
        rewritten.messageId === PLACEHOLDER_ASSISTANT_ID
      ) {
        rewritten.messageId = assistantMessageId;
      }
      return rewritten;
    });
}

export function splitBefore(events, predicate) {
  const index = events.findIndex(predicate);
  assert.notEqual(index, -1, "Expected fixture barrier event to exist");
  return [events.slice(0, index), events.slice(index)];
}

export function buildLegacyAnswerEvents({
  assistantMessageId,
  text,
  sources = [],
}) {
  return [
    { type: "RUN_STARTED", protocolVersion: "1.0" },
    {
      type: "CUSTOM",
      name: "metadata",
      value: { sourceCount: sources.length },
    },
    { type: "CUSTOM", name: "citations", value: { sources } },
    {
      type: "TEXT_MESSAGE_START",
      messageId: assistantMessageId,
      role: "assistant",
    },
    {
      type: "TEXT_MESSAGE_CONTENT",
      messageId: assistantMessageId,
      delta: text,
    },
    { type: "CUSTOM", name: "sources.final", value: { sources } },
    { type: "TEXT_MESSAGE_END", messageId: assistantMessageId },
    { type: "RUN_FINISHED" },
  ];
}

export function savedSource({
  citation,
  documentId,
  documentName,
  chunkIndex,
  score,
  isCited = true,
}) {
  return {
    citation,
    document_id: documentId,
    document_name: documentName,
    chunk_index: chunkIndex,
    score,
    is_cited: isCited,
  };
}

export function savedMessage({
  id,
  role,
  content,
  sources = [],
  createdAt = "2026-01-01T00:00:00Z",
}) {
  return {
    id,
    role,
    content,
    created_at: createdAt,
    updated_at: createdAt,
    sources,
    feedback: null,
  };
}

export function savedTurn({
  userId = IDS.userMsg1,
  assistantId = IDS.assistantMsg1,
  prompt,
  answer,
  sources = [],
}) {
  return [
    savedMessage({ id: userId, role: "user", content: prompt }),
    savedMessage({
      id: assistantId,
      role: "assistant",
      content: answer,
      sources,
    }),
  ];
}

export function startNextServer(t) {
  const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");
  const child = spawn(
    process.execPath,
    [nextBin, "start", "-H", "127.0.0.1", "-p", "0"],
    {
      cwd: WEB_DIR,
      stdio: ["ignore", "pipe", "inherit"],
    }
  );
  t.after(() => child.kill());

  return new Promise((resolveOrigin, reject) => {
    child.once("exit", (code) => {
      reject(new Error(`Next server exited before ready (code ${code})`));
    });
    child.stdout.on("data", (chunk) => {
      const match = chunk.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
      if (match) resolveOrigin(match[0]);
    });
  });
}

// Installed via page.addInitScript so fetch returns a controlled ReadableStream
// for /messages/stream with explicit stage barriers and abort tracking.
export function balancedStreamInitScript() {
  const originalFetch = window.fetch.bind(window);
  const encoder = new TextEncoder();
  const plans = [];
  const requests = [];
  const streams = new Map();
  const holds = new Map();

  function parseHeaders(input, init) {
    const out = {};
    const source =
      init?.headers ?? (input instanceof Request ? input.headers : undefined);
    if (!source) return out;
    if (source instanceof Headers) {
      source.forEach((value, key) => {
        out[key.toLowerCase()] = value;
      });
      return out;
    }
    if (Array.isArray(source)) {
      for (const [key, value] of source)
        out[String(key).toLowerCase()] = String(value);
      return out;
    }
    for (const [key, value] of Object.entries(source)) {
      out[key.toLowerCase()] = String(value);
    }
    return out;
  }

  function rewriteEvent(event, threadId, runId) {
    const next = { ...event };
    if (next.type === "RUN_STARTED" || next.type === "RUN_FINISHED") {
      next.threadId = threadId;
      next.runId = runId;
    }
    if (
      next.type === "CUSTOM" &&
      next.name === "metadata" &&
      next.value &&
      typeof next.value === "object"
    ) {
      next.value = { ...next.value, conversationId: threadId };
    }
    return next;
  }

  function createDeferred() {
    let resolve;
    const promise = new Promise((r) => {
      resolve = r;
    });
    return { promise, resolve };
  }

  window.__balancedStream = {
    queueStream(id) {
      plans.push({ kind: "stream", id });
    },
    queueHttpError({ id, status, json, hold = false }) {
      plans.push({ kind: "http-error", id, status, json, hold });
    },
    enqueue(id, events) {
      const entry = streams.get(id);
      if (!entry) throw new Error(`Unknown stream id: ${id}`);
      if (entry.closed || entry.record.aborted) return;
      for (const event of events) {
        const frame = rewriteEvent(event, entry.threadId, entry.runId);
        entry.controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(frame)}\n\n`)
        );
      }
    },
    close(id) {
      const entry = streams.get(id);
      if (!entry || entry.closed) return;
      entry.closed = true;
      try {
        entry.controller.close();
      } catch {
        // Stream may already be cancelled/errored by AbortSignal.
      }
    },
    release(id) {
      const deferred = holds.get(id);
      if (!deferred) throw new Error(`No held response for id: ${id}`);
      holds.delete(id);
      deferred.resolve();
    },
    getRequests() {
      return requests.map((req) => ({ ...req }));
    },
    getRequestCount() {
      return requests.length;
    },
    isAborted(id) {
      return requests.find((req) => req.id === id)?.aborted ?? false;
    },
    isStreamOpen(id) {
      return streams.has(id);
    },
    reset() {
      plans.length = 0;
      requests.length = 0;
      streams.clear();
      holds.clear();
    },
  };

  window.fetch = async (input, init) => {
    const rawUrl =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    const method = (
      init?.method ?? (input instanceof Request ? input.method : "GET")
    ).toUpperCase();
    const url = new URL(rawUrl, window.location.origin);

    if (
      method !== "POST" ||
      !/\/api\/v2\/conversations\/[^/]+\/messages\/stream$/.test(url.pathname)
    ) {
      return originalFetch(input, init);
    }

    const rawBody = typeof init?.body === "string" ? init.body : "";
    const body = rawBody ? JSON.parse(rawBody) : null;
    const plan = plans.shift();
    const record = {
      id: plan?.id ?? `unplanned-${requests.length + 1}`,
      url: url.pathname,
      method,
      credentials:
        init?.credentials ??
        (input instanceof Request ? input.credentials : undefined),
      headers: parseHeaders(input, init),
      body,
      aborted: false,
    };
    requests.push(record);

    if (!plan) {
      throw new Error(
        `Unexpected stream POST to ${url.pathname} with no queued mock plan`
      );
    }

    const signal =
      init?.signal ?? (input instanceof Request ? input.signal : undefined);

    if (plan.kind === "http-error") {
      if (plan.hold) {
        const deferred = createDeferred();
        holds.set(plan.id, deferred);
        await deferred.promise;
      }
      return new Response(JSON.stringify(plan.json), {
        status: plan.status,
        headers: { "Content-Type": "application/json" },
      });
    }

    const threadId = body?.threadId ?? url.pathname.split("/").at(-3);
    const runId = body?.runId ?? `run-${plan.id}`;
    const stream = new ReadableStream({
      start(controller) {
        const entry = { controller, record, threadId, runId, closed: false };
        streams.set(plan.id, entry);
        if (signal) {
          const onAbort = () => {
            record.aborted = true;
            if (!entry.closed) {
              entry.closed = true;
              try {
                controller.close();
              } catch {
                // Already closed.
              }
            }
          };
          if (signal.aborted) onAbort();
          else signal.addEventListener("abort", onAbort, { once: true });
        }
      },
      cancel() {
        record.aborted = true;
        const entry = streams.get(plan.id);
        if (entry) entry.closed = true;
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
      },
    });
  };
}

export async function createApiMock(page, origin) {
  const project = {
    id: IDS.project,
    knowledge_base_id: IDS.kb,
    name: "Alpha",
    created_at: "2026-01-01T00:00:00Z",
  };
  const pageInfo = { page_size: 20, has_next_page: false, next_cursor: null };
  const makeConversation = (id, title = "Balanced Test") => ({
    id,
    knowledge_base_id: IDS.kb,
    title,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  });

  const conversations = new Map(
    [
      IDS.conversation,
      IDS.refinedConversation,
      IDS.degradedConversation,
      IDS.failureConversation,
      IDS.timeoutConversation,
      IDS.stopConversation,
      IDS.disabledErrorConversation,
      IDS.fastConversation,
    ].map((id) => [id, makeConversation(id)])
  );

  // Stored chronologically by tests; returned newest-first to match V2 API.
  const histories = new Map();
  const historyCalls = new Map();
  let heldHistory = null;

  function corsHeaders() {
    return {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Headers": "content-type, accept, authorization",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    };
  }

  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!url.pathname.includes("/api/")) {
      return url.origin === origin ? route.continue() : route.abort();
    }
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: corsHeaders() });
    }
    const respond = (json, status = 200) =>
      route.fulfill({ json, status, headers: corsHeaders() });

    if (url.pathname.endsWith("/auth/me")) {
      return respond({
        id: "user-1",
        name: "Tester",
        email: "test@example.com",
      });
    }
    if (url.pathname.endsWith("/api/v1/projects")) {
      return respond({ results: [project] });
    }
    if (
      request.method() === "POST" &&
      url.pathname.endsWith(`/api/v1/projects/${IDS.project}/conversations`)
    ) {
      const created = makeConversation(IDS.createdConversation, null);
      conversations.set(created.id, created);
      return respond(created, 201);
    }
    if (url.pathname.endsWith(`/api/v1/projects/${IDS.project}`)) {
      return respond(project);
    }
    if (url.pathname.endsWith("/api/v1/projects/document-summary")) {
      return respond({ counts: { [IDS.kb]: 2 }, recent: [] });
    }
    if (url.pathname.endsWith(`/api/v1/knowledge-bases/${IDS.kb}/documents`)) {
      return respond({ results: [] });
    }
    if (
      url.pathname.endsWith(`/api/v2/knowledge-bases/${IDS.kb}/conversations`)
    ) {
      return respond({
        items: Array.from(conversations.values()),
        page_info: pageInfo,
      });
    }
    if (url.pathname.endsWith("/api/v1/chat/models")) {
      return respond(MODELS_RESPONSE);
    }
    const convMatch = url.pathname.match(/\/api\/v1\/conversations\/([^/]+)$/);
    if (convMatch) {
      const conv = conversations.get(convMatch[1]);
      return conv ? respond(conv) : respond({ detail: "Not found" }, 404);
    }
    const msgMatch = url.pathname.match(
      /\/api\/v2\/conversations\/([^/]+)\/messages$/
    );
    if (msgMatch) {
      const convId = msgMatch[1];
      historyCalls.set(convId, (historyCalls.get(convId) ?? 0) + 1);
      if (
        heldHistory &&
        (!heldHistory.convId || heldHistory.convId === convId)
      ) {
        const activeHold = heldHistory;
        heldHistory = null;
        activeHold.onRequested();
        await activeHold.promise;
      }
      return respond({
        items: [...(histories.get(convId) ?? [])].reverse(),
        page_info: pageInfo,
      });
    }
    if (url.pathname.includes("/feedback")) {
      return respond({ ok: true });
    }
    return respond({ detail: `Unmocked API route: ${url.pathname}` }, 404);
  });

  return {
    setHistory(convId, items) {
      histories.set(convId, items);
    },
    getHistoryCallCount(convId) {
      return historyCalls.get(convId) ?? 0;
    },
    holdNextHistory(convId) {
      let resolveRelease;
      let resolveRequested;
      const promise = new Promise((r) => {
        resolveRelease = r;
      });
      const requested = new Promise((r) => {
        resolveRequested = r;
      });
      heldHistory = {
        convId,
        promise,
        onRequested: () => resolveRequested(),
      };
      return {
        requested,
        release: () => resolveRelease(),
      };
    },
  };
}

export async function queueStream(page, id) {
  await page.evaluate(
    (streamId) => window.__balancedStream.queueStream(streamId),
    id
  );
}

export async function queueHttpError(page, plan) {
  await page.evaluate(
    (config) => window.__balancedStream.queueHttpError(config),
    plan
  );
}

export async function releaseStream(page, id) {
  await page.evaluate(
    (streamId) => window.__balancedStream.release(streamId),
    id
  );
}

export async function getStreamRequests(page) {
  return page.evaluate(() => window.__balancedStream.getRequests());
}

export async function getStreamRequestCount(page) {
  return page.evaluate(() => window.__balancedStream.getRequestCount());
}

export async function isStreamAborted(page, id) {
  return page.evaluate(
    (streamId) => window.__balancedStream.isAborted(streamId),
    id
  );
}

export async function waitForStreamRequestCount(page, count) {
  await page.waitForFunction(
    (expected) => window.__balancedStream.getRequestCount() >= expected,
    count
  );
}

export async function waitForStreamOpen(page, id) {
  await page.waitForFunction(
    (streamId) => window.__balancedStream.isStreamOpen(streamId),
    id
  );
}

export async function enqueueStream(page, id, events) {
  await page.evaluate(
    ([streamId, frames]) => {
      window.__balancedStream.enqueue(streamId, frames);
    },
    [id, events]
  );
}

export async function closeStream(page, id) {
  await page.evaluate((streamId) => {
    window.__balancedStream.close(streamId);
  }, id);
}

export async function waitForEditorEnabled(page) {
  await page.waitForFunction(() => {
    const editor = document.querySelector('textarea[aria-label="Message"]');
    return Boolean(editor && !editor.disabled);
  });
}

export function transcriptItems(page) {
  return page.locator(
    '[role="region"][aria-label="Conversation history"] [role="listitem"]'
  );
}

export async function openModelMenu(page) {
  const trigger = page.getByRole("button", { name: /^Model:/ });
  await trigger.click();
  await page.getByText("Effort", { exact: true }).waitFor();
}

export async function selectEffortByButton(page, label) {
  await openModelMenu(page);
  await page.getByRole("button", { name: label, exact: true }).click();
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: new RegExp(`Effort: ${label}$`) })
    .waitFor();
}

export async function sendPrompt(page, text) {
  const editor = page.getByRole("textbox", { name: "Message" });
  await editor.fill(text);
  await page.getByRole("button", { name: "Send message" }).click();
}

export function conversationUrl(origin, convId) {
  return `${origin}/dashboard/${IDS.project}/c/${convId}`;
}
