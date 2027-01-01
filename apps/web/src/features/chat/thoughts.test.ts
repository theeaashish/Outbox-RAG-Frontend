import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BALANCED_PROGRESS_EVENT_NAME,
  MAX_DOCUMENT_NAME_LENGTH,
  MAX_PROGRESS_DELTA_LENGTH,
  MAX_PROGRESS_ID_LENGTH,
  MAX_RESULT_DOCUMENTS,
  decodeProgressEvent,
  isInterceptedProgressChunkType,
  parseBalancedProgressCustomEvent,
} from "./ag-ui-progress";
import { isBalancedMetadataValue } from "./ag-ui-protocol";
import {
  MAX_SEARCH_QUERY_LENGTH,
  MAX_THOUGHT_ITEMS_PER_STEP,
  MAX_THOUGHT_SUMMARY_LENGTH,
  MAX_TOOL_ARGS_BUFFER_LENGTH,
  applyThoughtsProgressEvent,
  createThoughtsTimeline,
  getActiveThoughtsStep,
  settleThoughtsTimeline,
} from "./thoughts";

const conversationId = "11111111-1111-4111-8111-111111111111";

describe("ag-ui-progress decoder", () => {
  it("reuses strict Balanced metadata validation from ag-ui-protocol", () => {
    assert.equal(
      isBalancedMetadataValue(
        { conversationId, effort: "balanced" },
        conversationId
      ),
      true
    );
    assert.equal(
      isBalancedMetadataValue(
        { conversationId, sourceCount: 0 },
        conversationId
      ),
      false
    );
    assert.equal(
      isBalancedMetadataValue(
        { conversationId, effort: "balanced", sourceCount: 0 },
        conversationId
      ),
      false
    );
    assert.equal(
      isBalancedMetadataValue(
        { conversationId, effort: "balanced" },
        "99999999-9999-4999-8999-999999999999"
      ),
      false
    );
  });

  it("intercepts all 11 supported types plus deprecated and future progress-family types", () => {
    const expected = [
      "STEP_STARTED",
      "STEP_FINISHED",
      "REASONING_START",
      "REASONING_END",
      "REASONING_MESSAGE_START",
      "REASONING_MESSAGE_CONTENT",
      "REASONING_MESSAGE_END",
      "TOOL_CALL_START",
      "TOOL_CALL_ARGS",
      "TOOL_CALL_END",
      "TOOL_CALL_RESULT",
      "THINKING_START",
      "THINKING_END",
      "THINKING_TEXT_MESSAGE_START",
      "THINKING_TEXT_MESSAGE_CONTENT",
      "THINKING_TEXT_MESSAGE_END",
      "REASONING_MESSAGE_CHUNK",
      "REASONING_ENCRYPTED_VALUE",
      "TOOL_CALL_CHUNK",
      "ACTIVITY_SNAPSHOT",
      "ACTIVITY_DELTA",
      "STEP_FUTURE",
      "REASONING_FUTURE",
      "TOOL_FUTURE",
      "THINKING_FUTURE",
      "ACTIVITY_FUTURE",
    ];
    for (const type of expected) {
      assert.equal(isInterceptedProgressChunkType(type), true, type);
    }
    assert.equal(isInterceptedProgressChunkType("TEXT_MESSAGE_CONTENT"), false);
    assert.equal(isInterceptedProgressChunkType("CUSTOM"), false);
    assert.equal(isInterceptedProgressChunkType("RUN_FINISHED"), false);
  });

  it("strips extra/secret fields and caps distinct document titles on TOOL_CALL_RESULT", () => {
    const decoded = decodeProgressEvent({
      type: "TOOL_CALL_RESULT",
      messageId: "m1",
      toolCallId: "tc1",
      role: "tool",
      rawEvent: { leak: true },
      content: JSON.stringify({
        status: "ok",
        matches: 9,
        secret: "hidden",
        documents: [
          "a.md",
          " a.md ",
          "",
          "b.md",
          "c.md",
          "d.md",
          "e.md",
          "f.md",
          "x".repeat(MAX_DOCUMENT_NAME_LENGTH + 50),
        ],
      }),
    });

    assert.equal(decoded?.type, "TOOL_CALL_RESULT");
    if (decoded?.type === "TOOL_CALL_RESULT") {
      assert.deepEqual(decoded.outcome, {
        status: "ok",
        matches: 9,
        documents: ["a.md", "b.md", "c.md", "d.md", "e.md"],
      });
    }
  });

  it("strips TanStack toolName alias and rejects malformed or oversized payloads and IDs", () => {
    const start = decodeProgressEvent({
      type: "TOOL_CALL_START",
      toolCallId: "tc1",
      toolCallName: "search_sources",
      toolName: "search_sources",
      timestamp: 123,
    });
    assert.deepEqual(start, {
      type: "TOOL_CALL_START",
      toolCallId: "tc1",
      toolCallName: "search_sources",
    });

    assert.equal(
      decodeProgressEvent({ type: "STEP_STARTED", stepName: "other" }),
      null
    );
    assert.equal(
      decodeProgressEvent({
        type: "REASONING_START",
        messageId: "x".repeat(MAX_PROGRESS_ID_LENGTH + 1),
      }),
      null
    );
    assert.equal(
      decodeProgressEvent({
        type: "REASONING_MESSAGE_START",
        messageId: "r1",
        role: "assistant",
      }),
      null
    );
    assert.equal(
      decodeProgressEvent({
        type: "TOOL_CALL_START",
        toolCallId: "tc1",
        toolCallName: "other_tool",
      }),
      null
    );
    assert.equal(
      decodeProgressEvent({
        type: "TOOL_CALL_ARGS",
        toolCallId: "tc1",
        delta: "x".repeat(MAX_PROGRESS_DELTA_LENGTH + 1),
      }),
      null
    );
    assert.equal(
      decodeProgressEvent({
        type: "TOOL_CALL_RESULT",
        messageId: "m1",
        toolCallId: "tc1",
        role: "tool",
        content: '{"status":"error","code":"unexpected"}',
      }),
      null
    );
    assert.equal(
      decodeProgressEvent({
        type: "TOOL_CALL_RESULT",
        messageId: "m1",
        toolCallId: "tc1",
        role: "tool",
        content: "not-json",
      }),
      null
    );
    assert.equal(MAX_RESULT_DOCUMENTS, 5);
  });

  it("validates the private custom payload strictly", () => {
    const valid = parseBalancedProgressCustomEvent(
      BALANCED_PROGRESS_EVENT_NAME,
      {
        runId: "run-1",
        event: { type: "STEP_STARTED", stepName: "planning" },
      }
    );
    assert.deepEqual(valid, {
      runId: "run-1",
      event: { type: "STEP_STARTED", stepName: "planning" },
    });

    assert.equal(
      parseBalancedProgressCustomEvent("other", {
        runId: "run-1",
        event: { type: "STEP_STARTED", stepName: "planning" },
      }),
      null
    );
    assert.equal(
      parseBalancedProgressCustomEvent(BALANCED_PROGRESS_EVENT_NAME, {
        runId: "run-1",
        extra: true,
        event: { type: "STEP_STARTED", stepName: "planning" },
      }),
      null
    );
    assert.equal(
      parseBalancedProgressCustomEvent(BALANCED_PROGRESS_EVENT_NAME, {
        runId: "",
        event: { type: "STEP_STARTED", stepName: "planning" },
      }),
      null
    );
  });
});

describe("thoughts pure reducer", () => {
  it("handles prototype-property server IDs safely on orphaned and valid events", () => {
    const dangerousIds = ["constructor", "toString", "__proto__"];
    const fresh = createThoughtsTimeline("run-proto");

    for (const id of dangerousIds) {
      assert.equal(
        applyThoughtsProgressEvent(fresh, {
          type: "TOOL_CALL_ARGS",
          toolCallId: id,
          delta: '{"query":"boom"}',
        }),
        fresh
      );
      assert.equal(
        applyThoughtsProgressEvent(fresh, {
          type: "TOOL_CALL_END",
          toolCallId: id,
        }),
        fresh
      );
      assert.equal(
        applyThoughtsProgressEvent(fresh, {
          type: "TOOL_CALL_RESULT",
          messageId: id,
          toolCallId: id,
          role: "tool",
          outcome: { status: "ok", matches: 0, documents: [] },
        }),
        fresh
      );
      assert.equal(
        applyThoughtsProgressEvent(fresh, {
          type: "REASONING_MESSAGE_CONTENT",
          messageId: id,
          delta: "nope",
        }),
        fresh
      );
    }

    // Valid opaque IDs matching prototype keys work cleanly too.
    let t = applyThoughtsProgressEvent(fresh, {
      type: "STEP_STARTED",
      stepName: "retrieving",
    });
    for (const id of dangerousIds) {
      t = applyThoughtsProgressEvent(t, {
        type: "TOOL_CALL_START",
        toolCallId: id,
        toolCallName: "search_sources",
      });
      t = applyThoughtsProgressEvent(t, {
        type: "TOOL_CALL_ARGS",
        toolCallId: id,
        delta: `{"query":"q-${id}"}`,
      });
      t = applyThoughtsProgressEvent(t, {
        type: "TOOL_CALL_END",
        toolCallId: id,
      });
      t = applyThoughtsProgressEvent(t, {
        type: "TOOL_CALL_RESULT",
        messageId: `res-${id}`,
        toolCallId: id,
        role: "tool",
        outcome: { status: "ok", matches: 1, documents: ["doc.md"] },
      });
    }
    assert.deepEqual(
      t.steps[0]?.items.map((item) =>
        item.kind === "search" ? item.query : ""
      ),
      ["q-constructor", "q-toString", "q-__proto__"]
    );
  });

  it("enforces sequential step opens, repeated retrieving after close, and summary-step scoping", () => {
    let t = createThoughtsTimeline("run-seq");

    // Orphaned close before any open.
    assert.equal(
      applyThoughtsProgressEvent(t, {
        type: "STEP_FINISHED",
        stepName: "planning",
      }),
      t
    );

    t = applyThoughtsProgressEvent(t, {
      type: "STEP_STARTED",
      stepName: "planning",
    });
    // Duplicate STEP_STARTED while open is ignored (same reference).
    assert.equal(
      applyThoughtsProgressEvent(t, {
        type: "STEP_STARTED",
        stepName: "planning",
      }),
      t
    );
    assert.equal(
      applyThoughtsProgressEvent(t, {
        type: "STEP_STARTED",
        stepName: "retrieving",
      }),
      t
    );
    t = applyThoughtsProgressEvent(t, {
      type: "STEP_FINISHED",
      stepName: "planning",
    });
    // Duplicate planning after close is ignored.
    assert.equal(
      applyThoughtsProgressEvent(t, {
        type: "STEP_STARTED",
        stepName: "planning",
      }),
      t
    );

    // First retrieving pass; summary spans are rejected during retrieving.
    t = applyThoughtsProgressEvent(t, {
      type: "STEP_STARTED",
      stepName: "retrieving",
    });
    assert.equal(
      applyThoughtsProgressEvent(t, {
        type: "REASONING_START",
        messageId: "bad-span",
      }),
      t
    );
    t = applyThoughtsProgressEvent(t, {
      type: "STEP_FINISHED",
      stepName: "retrieving",
    });

    // Optional refining pass allows summaries.
    t = applyThoughtsProgressEvent(t, {
      type: "STEP_STARTED",
      stepName: "refining",
    });
    t = applyThoughtsProgressEvent(t, {
      type: "REASONING_START",
      messageId: "ref-span",
    });
    t = applyThoughtsProgressEvent(t, {
      type: "REASONING_MESSAGE_START",
      messageId: "ref-msg",
      role: "reasoning",
    });
    t = applyThoughtsProgressEvent(t, {
      type: "REASONING_MESSAGE_CONTENT",
      messageId: "ref-msg",
      delta: "Checking whether more evidence helps.",
    });
    assert.equal(t.steps[2]?.items.length, 1);
    t = applyThoughtsProgressEvent(t, {
      type: "STEP_FINISHED",
      stepName: "refining",
    });
    assert.equal(t.steps[2]?.items[0]?.status, "completed");

    // Second retrieving pass after real close is preserved as passIndex 1.
    t = applyThoughtsProgressEvent(t, {
      type: "STEP_STARTED",
      stepName: "retrieving",
    });
    t = applyThoughtsProgressEvent(t, {
      type: "STEP_FINISHED",
      stepName: "retrieving",
    });

    // Synthesizing rejects reasoning spans and blocks any subsequent steps.
    t = applyThoughtsProgressEvent(t, {
      type: "STEP_STARTED",
      stepName: "synthesizing",
    });
    assert.equal(
      applyThoughtsProgressEvent(t, {
        type: "REASONING_START",
        messageId: "synth-span",
      }),
      t
    );
    t = applyThoughtsProgressEvent(t, {
      type: "STEP_FINISHED",
      stepName: "synthesizing",
    });
    assert.equal(
      applyThoughtsProgressEvent(t, {
        type: "STEP_STARTED",
        stepName: "retrieving",
      }),
      t
    );

    assert.deepEqual(
      t.steps.map((step) => [step.name, step.passIndex]),
      [
        ["planning", 0],
        ["retrieving", 0],
        ["refining", 0],
        ["retrieving", 1],
        ["synthesizing", 0],
      ]
    );
  });

  it("bounds summaries, discards overflowing/malformed tool args, and settles without transient buffers", () => {
    let t = createThoughtsTimeline("run-2");
    t = applyThoughtsProgressEvent(t, {
      type: "STEP_STARTED",
      stepName: "planning",
    });
    t = applyThoughtsProgressEvent(t, {
      type: "REASONING_START",
      messageId: "span-1",
    });
    t = applyThoughtsProgressEvent(t, {
      type: "REASONING_MESSAGE_START",
      messageId: "msg-1",
      role: "reasoning",
    });
    t = applyThoughtsProgressEvent(t, {
      type: "REASONING_MESSAGE_CONTENT",
      messageId: "msg-1",
      delta: "a".repeat(MAX_THOUGHT_SUMMARY_LENGTH + 40),
    });

    const summary = t.steps[0]?.items[0];
    assert.equal(summary?.kind, "summary");
    if (summary?.kind === "summary") {
      assert.equal(summary.text.length, MAX_THOUGHT_SUMMARY_LENGTH);
      assert.equal(summary.truncated, true);
      assert.equal(summary.status, "running");
    }

    // Closing the span closes any open reasoning message inside it.
    t = applyThoughtsProgressEvent(t, {
      type: "REASONING_END",
      messageId: "span-1",
    });
    const closedSummary = t.steps[0]?.items[0];
    if (closedSummary?.kind === "summary") {
      assert.equal(closedSummary.status, "completed");
    }

    t = applyThoughtsProgressEvent(t, {
      type: "STEP_FINISHED",
      stepName: "planning",
    });
    t = applyThoughtsProgressEvent(t, {
      type: "STEP_STARTED",
      stepName: "retrieving",
    });
    t = applyThoughtsProgressEvent(t, {
      type: "TOOL_CALL_START",
      toolCallId: "tc-overflow",
      toolCallName: "search_sources",
      parentMessageId: "parent-a",
    });
    // Mismatched parentMessageId is ignored.
    assert.equal(
      applyThoughtsProgressEvent(t, {
        type: "TOOL_CALL_START",
        toolCallId: "tc-mismatch",
        toolCallName: "search_sources",
        parentMessageId: "parent-b",
      }),
      t
    );
    t = applyThoughtsProgressEvent(t, {
      type: "TOOL_CALL_ARGS",
      toolCallId: "tc-overflow",
      delta: `{"query":"${"q".repeat(MAX_TOOL_ARGS_BUFFER_LENGTH)}"}`,
    });
    t = applyThoughtsProgressEvent(t, {
      type: "TOOL_CALL_END",
      toolCallId: "tc-overflow",
    });
    const overflowSearch = t.steps[1]?.items[0];
    assert.equal(overflowSearch?.kind, "search");
    if (overflowSearch?.kind === "search") {
      assert.equal(overflowSearch.query, undefined);
      assert.equal(overflowSearch.argsClosed, true);
      assert.equal(overflowSearch.status, "running");
    }

    // Query length is capped when JSON parses; extra keys are ignored.
    t = applyThoughtsProgressEvent(t, {
      type: "TOOL_CALL_START",
      toolCallId: "tc-long-query",
      toolCallName: "search_sources",
    });
    t = applyThoughtsProgressEvent(t, {
      type: "TOOL_CALL_ARGS",
      toolCallId: "tc-long-query",
      delta: JSON.stringify({
        query: "x".repeat(MAX_SEARCH_QUERY_LENGTH + 25),
        secret: "ignore-me",
      }),
    });
    t = applyThoughtsProgressEvent(t, {
      type: "TOOL_CALL_END",
      toolCallId: "tc-long-query",
    });
    const longQuerySearch = t.steps[1]?.items[1];
    assert.equal(longQuerySearch?.kind, "search");
    if (longQuerySearch?.kind === "search") {
      assert.equal(longQuerySearch.query?.length, MAX_SEARCH_QUERY_LENGTH);
    }

    // Settling drops internal bookkeeping and is idempotent.
    const settled = settleThoughtsTimeline(t, "stopped");
    assert.equal(settled.status, "stopped");
    assert.equal(settled.internal, undefined);
    assert.equal("internal" in settled, false);
    assert.equal(settled.steps[1]?.status, "stopped");
    assert.equal(settled.steps[1]?.items[0]?.status, "stopped");
    assert.equal(settled.steps[1]?.items[1]?.status, "stopped");
    assert.equal(getActiveThoughtsStep(settled), undefined);
    assert.equal(JSON.stringify(settled).includes("ignore-me"), false);
    assert.equal(settleThoughtsTimeline(settled, "error"), settled);
    assert.equal(
      applyThoughtsProgressEvent(settled, {
        type: "STEP_STARTED",
        stepName: "synthesizing",
      }),
      settled
    );
  });

  it("enforces max search items per retrieving step", () => {
    let t = createThoughtsTimeline("run-caps");
    t = applyThoughtsProgressEvent(t, {
      type: "STEP_STARTED",
      stepName: "retrieving",
    });
    for (let i = 0; i < MAX_THOUGHT_ITEMS_PER_STEP + 5; i++) {
      t = applyThoughtsProgressEvent(t, {
        type: "TOOL_CALL_START",
        toolCallId: `tc-${i}`,
        toolCallName: "search_sources",
      });
    }
    assert.equal(t.steps[0]?.items.length, MAX_THOUGHT_ITEMS_PER_STEP);
  });
});
