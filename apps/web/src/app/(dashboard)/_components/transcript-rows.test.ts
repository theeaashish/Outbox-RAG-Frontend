import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyThoughtsProgressEvent,
  createThoughtsTimeline,
  settleThoughtsTimeline,
  type ChatMessage,
} from "@/features/chat";
import type { EvictedRow } from "@/lib/cursor-pages";
import type { ThoughtsEntry } from "../_hooks/chat-thoughts-state";
import { latestAssistantTurn } from "./assistant-turn";
import { buildTranscriptRows, thoughtsRowId } from "./transcript-rows";

const CONVERSATION_ID = "11111111-1111-4111-8111-111111111111";

function msg(
  id: string,
  role: "user" | "assistant",
  content: string,
  status: ChatMessage["status"] = "complete"
): ChatMessage {
  return {
    id,
    role,
    content,
    status,
    createdAt: "",
    conversationId: CONVERSATION_ID,
    sources: [],
  };
}

function makeEntry(overrides: Partial<ThoughtsEntry> = {}): ThoughtsEntry {
  const timeline = applyThoughtsProgressEvent(
    createThoughtsTimeline(overrides.runId ?? "run-1"),
    { type: "STEP_STARTED", stepName: "planning" }
  );
  return {
    conversationId: CONVERSATION_ID,
    epoch: 1,
    runId: "run-1",
    timeline,
    hasTextContent: false,
    visible: true,
    disclosureIntent: "auto",
    ...overrides,
  };
}

describe("transcript-rows", () => {
  it("preserves exact message order and standard spacing when no Thoughts exist", () => {
    const u1 = msg("u1", "user", "Hi");
    const a1 = msg("a1", "assistant", "Hello");
    const { olderRows, recentRows } = buildTranscriptRows({
      older: [],
      recent: [u1, a1],
    });
    assert.deepEqual(olderRows, []);
    assert.deepEqual(recentRows, [
      { kind: "message", id: "u1", message: u1, compactTop: false },
      { kind: "message", id: "a1", message: a1, compactTop: false },
    ]);
  });

  it("hides reserved active Thoughts until visible", () => {
    const u1 = msg("u1", "user", "Hi");
    const reserved = makeEntry({
      timeline: createThoughtsTimeline("run-1"),
      visible: false,
    });
    const { recentRows } = buildTranscriptRows({
      older: [],
      recent: [u1],
      activeThoughts: reserved,
    });
    assert.deepEqual(
      recentRows.map((row) => row.id),
      ["u1"]
    );
  });

  it("keeps the exact same row key from pre-text through first text and canonical replacement", () => {
    const u1 = msg("u1", "user", "How do retries work?");
    const key = thoughtsRowId("run-1");

    // 1. Progress visible before assistant text exists.
    const activeBeforeText = makeEntry({ runId: "run-1" });
    const step1 = buildTranscriptRows({
      older: [],
      recent: [u1],
      activeThoughts: activeBeforeText,
    });
    assert.deepEqual(
      step1.recentRows.map((r) => [r.kind, r.id]),
      [
        ["message", "u1"],
        ["thoughts", key],
      ]
    );

    // 2. First text arrives with server assistant ID.
    const a1Live = msg("a1", "assistant", "Idempotency keys...", "streaming");
    const activeWithText = makeEntry({
      runId: "run-1",
      assistantMessageId: "a1",
      hasTextContent: true,
    });
    const step2 = buildTranscriptRows({
      older: [],
      recent: [u1, a1Live],
      activeThoughts: activeWithText,
    });
    assert.deepEqual(
      step2.recentRows.map((r) => [r.kind, r.id]),
      [
        ["message", "u1"],
        ["thoughts", key],
        ["message", "a1"],
      ]
    );
    assert.equal(
      step2.recentRows[2]?.kind === "message" && step2.recentRows[2].compactTop,
      true
    );

    // 3. Canonical history replaces active entry with byMessageId entry.
    const a1Saved = msg("a1", "assistant", "Idempotency keys last 24h.");
    const completed = makeEntry({
      runId: "run-1",
      assistantMessageId: "a1",
      hasTextContent: true,
      timeline: settleThoughtsTimeline(activeWithText.timeline, "completed"),
    });
    const step3 = buildTranscriptRows({
      older: [],
      recent: [u1, a1Saved],
      activeThoughts: null,
      thoughtsByMessageId: new Map([["a1", completed]]),
    });
    assert.deepEqual(
      step3.recentRows.map((r) => [r.kind, r.id]),
      [
        ["message", "u1"],
        ["thoughts", key],
        ["message", "a1"],
      ]
    );
    assert.equal(
      step3.recentRows[1]?.kind === "thoughts" && step3.recentRows[1].messageId,
      "a1"
    );
  });

  it("keeps pre-step error or stopped Thoughts visible on empty rollback", () => {
    const failedBeforeStep = makeEntry({
      runId: "run-fail",
      timeline: settleThoughtsTimeline(
        createThoughtsTimeline("run-fail"),
        "error"
      ),
      failure: {
        kind: "provider",
        message: "The assistant could not finish generating a response.",
        reconcile: true,
      },
      visible: true,
    });
    const { olderRows, recentRows } = buildTranscriptRows({
      older: [],
      recent: [],
      activeThoughts: failedBeforeStep,
    });
    assert.equal(olderRows.length, 0);
    assert.equal(recentRows.length, 1);
    assert.equal(recentRows[0]?.kind, "thoughts");
    assert.equal(recentRows[0]?.id, thoughtsRowId("run-fail"));
  });

  it("places older completed timelines ahead of older answers, preserves evicted rows, and deduplicates active run IDs", () => {
    const evicted: EvictedRow = {
      id: "evicted-1",
      evictedCursor: "cursor-1",
    };
    const uOld = msg("u0", "user", "Old question");
    const aOld = msg("a0", "assistant", "Old answer");
    const uRecent = msg("u1", "user", "New question");
    const aRecent = msg("a1", "assistant", "New answer");

    const oldEntry = makeEntry({
      runId: "run-0",
      assistantMessageId: "a0",
      timeline: settleThoughtsTimeline(makeEntry().timeline, "completed"),
    });
    const activeSameRun = makeEntry({
      runId: "run-1",
      assistantMessageId: "a1",
      hasTextContent: true,
    });
    const duplicateInMap = makeEntry({
      runId: "run-1",
      assistantMessageId: "a1",
      timeline: settleThoughtsTimeline(activeSameRun.timeline, "completed"),
    });

    const { olderRows, recentRows } = buildTranscriptRows({
      older: [evicted, uOld, aOld],
      recent: [uRecent, aRecent],
      activeThoughts: activeSameRun,
      thoughtsByMessageId: new Map([
        ["a0", oldEntry],
        ["a1", duplicateInMap],
      ]),
    });

    assert.deepEqual(
      olderRows.map((r) => ("evictedCursor" in r ? r.id : `${r.kind}:${r.id}`)),
      ["evicted-1", "message:u0", "thoughts:thoughts:run-0", "message:a0"]
    );
    assert.deepEqual(
      recentRows.map((r) => `${r.kind}:${r.id}`),
      ["message:u1", "thoughts:thoughts:run-1", "message:a1"]
    );
    assert.deepEqual(
      latestAssistantTurn([uRecent, aRecent], [evicted, uOld, aOld]),
      {
        id: "a1",
        prompt: "New question",
      }
    );
  });

  it("does not render completed map entries that have zero steps", () => {
    const u1 = msg("u1", "user", "Question");
    const a1 = msg("a1", "assistant", "Answer");
    const emptyCompleted = makeEntry({
      runId: "run-empty",
      assistantMessageId: "a1",
      timeline: settleThoughtsTimeline(
        createThoughtsTimeline("run-empty"),
        "completed"
      ),
    });
    const { recentRows } = buildTranscriptRows({
      older: [],
      recent: [u1, a1],
      thoughtsByMessageId: new Map([["a1", emptyCompleted]]),
    });
    assert.deepEqual(
      recentRows.map((r) => r.id),
      ["u1", "a1"]
    );
  });
});
