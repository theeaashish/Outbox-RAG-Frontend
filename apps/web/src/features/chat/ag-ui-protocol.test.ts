import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiError } from "@/lib/api";
import {
  BALANCED_DISABLED_BACKEND_MESSAGE,
  classifyChatFailure,
  isBalancedDisabledError,
  observeCustomEvent,
  observeRunEvent,
  type AgUiRunFence,
  type ChatStreamChunk,
} from "./ag-ui-protocol";

const conversationId = "11111111-1111-4111-8111-111111111111";
const otherConversationId = "22222222-2222-4222-8222-222222222222";
const sampleSource = {
  citation: 1,
  document_id: "33333333-3333-4333-8333-333333333331",
  document_name: "orders_api.md",
  chunk_index: 0,
  score: 0.84,
};

function makeRun(overrides: Partial<AgUiRunFence> = {}): AgUiRunFence {
  return {
    conversationId,
    epoch: 1,
    phase: "active",
    runId: "run-1",
    metadataSeen: false,
    citationsSeen: false,
    ...overrides,
  };
}

function asChunk(value: Record<string, unknown>): ChatStreamChunk {
  return value as unknown as ChatStreamChunk;
}

describe("AG-UI dual metadata validation", () => {
  it("accepts legacy metadata for Fast and Balanced casual turns without activating Balanced effort", () => {
    const run = makeRun();
    const res = observeCustomEvent(run, "metadata", {
      conversationId,
      sourceCount: 0,
    });
    assert.deepEqual(res, { type: "accepted" });
    assert.equal(run.metadataSeen, true);
    assert.equal(run.sourceCount, 0);
    assert.equal(run.effort, undefined);

    assert.equal(
      observeCustomEvent(run, "citations", { sources: [sampleSource] }).type,
      "protocol-error"
    );
    assert.equal(
      observeCustomEvent(run, "citations", { sources: [] }).type,
      "citations"
    );
  });

  it("accepts Balanced metadata and allows empty or populated citation batches", () => {
    for (const sources of [[], [sampleSource]]) {
      const run = makeRun();
      const res = observeCustomEvent(run, "metadata", {
        conversationId,
        effort: "balanced",
      });
      assert.deepEqual(res, { type: "accepted" });
      assert.equal(run.metadataSeen, true);
      assert.equal(run.effort, "balanced");
      assert.equal(run.sourceCount, undefined);

      const cit = observeCustomEvent(run, "citations", { sources });
      assert.equal(cit.type, "citations");
    }
  });

  it("rejects hybrid, malformed, wrong-conversation, duplicate, and late metadata", () => {
    const invalidPayloads: unknown[] = [
      { conversationId, sourceCount: 0, effort: "balanced" },
      { conversationId, sourceCount: 1, effort: "balanced" },
      { conversationId, sourceCount: -1 },
      { conversationId, sourceCount: 1.5 },
      { conversationId, effort: "fast" },
      { conversationId, effort: "deep" },
      { conversationId },
      { conversationId, sourceCount: 0, extra: true },
      { conversationId, effort: "balanced", extra: true },
      { conversationId: "not-a-uuid", effort: "balanced" },
      { conversationId: otherConversationId, sourceCount: 0 },
      { conversationId: otherConversationId, effort: "balanced" },
    ];

    for (const payload of invalidPayloads) {
      const run = makeRun();
      assert.deepEqual(
        observeCustomEvent(run, "metadata", payload),
        { type: "protocol-error" },
        `expected rejection for ${JSON.stringify(payload)}`
      );
      assert.equal(run.metadataSeen, false);
    }

    // Duplicate metadata (same and mixed shapes)
    for (const [first, second] of [
      [
        { conversationId, sourceCount: 0 },
        { conversationId, sourceCount: 0 },
      ],
      [
        { conversationId, effort: "balanced" },
        { conversationId, effort: "balanced" },
      ],
      [
        { conversationId, sourceCount: 0 },
        { conversationId, effort: "balanced" },
      ],
      [
        { conversationId, effort: "balanced" },
        { conversationId, sourceCount: 0 },
      ],
    ]) {
      const run = makeRun();
      assert.equal(observeCustomEvent(run, "metadata", first).type, "accepted");
      assert.equal(
        observeCustomEvent(run, "metadata", second).type,
        "protocol-error"
      );
    }

    // Metadata after answer text started
    const afterText = makeRun({ assistantMessageId: "msg-1" });
    assert.equal(
      observeCustomEvent(afterText, "metadata", {
        conversationId,
        effort: "balanced",
      }).type,
      "protocol-error"
    );
  });
});

describe("AG-UI citations and sources.final ordering", () => {
  it("enforces metadata -> single citations -> text -> sources.final -> text end -> finish", () => {
    const run = makeRun({ metadataSeen: true, sourceCount: 1 });

    // Count mismatch rejected without consuming citationsSeen
    assert.equal(
      observeCustomEvent(run, "citations", { sources: [] }).type,
      "protocol-error"
    );
    assert.equal(run.citationsSeen, false);

    // Valid batch accepted
    assert.equal(
      observeCustomEvent(run, "citations", { sources: [sampleSource] }).type,
      "citations"
    );
    assert.equal(run.citationsSeen, true);

    // Duplicate citations rejected
    assert.equal(
      observeCustomEvent(run, "citations", { sources: [sampleSource] }).type,
      "protocol-error"
    );

    // sources.final before text start or non-empty delta rejected
    assert.equal(
      observeCustomEvent(run, "sources.final", {
        sources: [{ ...sampleSource, is_cited: true }],
      }).type,
      "protocol-error"
    );
    assert.equal(
      observeRunEvent(
        run,
        asChunk({
          type: "TEXT_MESSAGE_START",
          messageId: "msg-1",
          role: "assistant",
        })
      ),
      "accepted"
    );
    assert.equal(
      observeCustomEvent(run, "sources.final", {
        sources: [{ ...sampleSource, is_cited: true }],
      }).type,
      "protocol-error"
    );
    assert.equal(
      observeRunEvent(
        run,
        asChunk({
          type: "TEXT_MESSAGE_CONTENT",
          messageId: "msg-1",
          delta: "",
        })
      ),
      "accepted"
    );
    assert.equal(
      observeCustomEvent(run, "sources.final", {
        sources: [{ ...sampleSource, is_cited: true }],
      }).type,
      "protocol-error"
    );

    // Valid final sources after non-empty answer delta
    assert.equal(
      observeRunEvent(
        run,
        asChunk({
          type: "TEXT_MESSAGE_CONTENT",
          messageId: "msg-1",
          delta: "Hello [1].",
        })
      ),
      "accepted"
    );
    assert.equal(
      observeCustomEvent(run, "sources.final", {
        sources: [{ ...sampleSource, is_cited: true }],
      }).type,
      "sources.final"
    );

    // Duplicate sources.final and content after sources.final rejected
    assert.equal(
      observeCustomEvent(run, "sources.final", {
        sources: [{ ...sampleSource, is_cited: true }],
      }).type,
      "protocol-error"
    );
    assert.equal(
      observeRunEvent(
        run,
        asChunk({
          type: "TEXT_MESSAGE_CONTENT",
          messageId: "msg-1",
          delta: "Late text",
        })
      ),
      "protocol-error"
    );

    // Text end and RUN_FINISHED succeed
    assert.equal(
      observeRunEvent(
        run,
        asChunk({ type: "TEXT_MESSAGE_END", messageId: "msg-1" })
      ),
      "accepted"
    );
    assert.equal(
      observeRunEvent(
        run,
        asChunk({
          type: "RUN_FINISHED",
          threadId: conversationId,
          runId: "run-1",
        })
      ),
      "accepted"
    );
    assert.deepEqual(run.terminal, { type: "finished" });
  });

  it("rejects citations after text start, sources.final after text end, and text start after sources.final", () => {
    const runAfterText = makeRun({
      metadataSeen: true,
      effort: "balanced",
      assistantMessageId: "msg-1",
    });
    assert.equal(
      observeCustomEvent(runAfterText, "citations", { sources: [] }).type,
      "protocol-error"
    );

    const runAfterTextEnd = makeRun({
      metadataSeen: true,
      effort: "balanced",
      citationsSeen: true,
      assistantMessageId: "msg-1",
      textContentSeen: true,
      textEnded: true,
    });
    assert.equal(
      observeCustomEvent(runAfterTextEnd, "sources.final", { sources: [] })
        .type,
      "protocol-error"
    );

    const runWithEarlyFinal = makeRun({
      metadataSeen: true,
      effort: "balanced",
      citationsSeen: true,
      sourcesFinalSeen: true,
    });
    assert.equal(
      observeRunEvent(
        runWithEarlyFinal,
        asChunk({
          type: "TEXT_MESSAGE_START",
          messageId: "msg-1",
          role: "assistant",
        })
      ),
      "protocol-error"
    );
  });
});

describe("AG-UI core lifecycle validation", () => {
  it("validates RUN_STARTED threadId, runId, and uniqueness", () => {
    assert.equal(
      observeRunEvent(
        makeRun({ phase: "awaiting-start", runId: undefined }),
        asChunk({
          type: "RUN_STARTED",
          threadId: otherConversationId,
          runId: "run-1",
        })
      ),
      "protocol-error"
    );
    assert.equal(
      observeRunEvent(
        makeRun({ phase: "awaiting-start", runId: undefined }),
        asChunk({
          type: "RUN_STARTED",
          threadId: conversationId,
          runId: "",
        })
      ),
      "protocol-error"
    );
    assert.equal(
      observeRunEvent(
        makeRun({ phase: "active", runId: "run-1" }),
        asChunk({
          type: "RUN_STARTED",
          threadId: conversationId,
          runId: "run-2",
        })
      ),
      "protocol-error"
    );
  });

  it("validates assistant role, ordering, messageId, and delta shape for text events", () => {
    // Text start before metadata/citations
    assert.equal(
      observeRunEvent(
        makeRun(),
        asChunk({
          type: "TEXT_MESSAGE_START",
          messageId: "msg-1",
          role: "assistant",
        })
      ),
      "protocol-error"
    );

    // Wrong role or missing messageId
    assert.equal(
      observeRunEvent(
        makeRun({
          metadataSeen: true,
          citationsSeen: true,
          effort: "balanced",
        }),
        asChunk({
          type: "TEXT_MESSAGE_START",
          messageId: "msg-1",
          role: "user",
        })
      ),
      "protocol-error"
    );
    assert.equal(
      observeRunEvent(
        makeRun({
          metadataSeen: true,
          citationsSeen: true,
          effort: "balanced",
        }),
        asChunk({
          type: "TEXT_MESSAGE_START",
          messageId: "",
          role: "assistant",
        })
      ),
      "protocol-error"
    );

    // Content before start
    const ready = makeRun({
      metadataSeen: true,
      citationsSeen: true,
      effort: "balanced",
    });
    assert.equal(
      observeRunEvent(
        ready,
        asChunk({
          type: "TEXT_MESSAGE_CONTENT",
          messageId: "msg-1",
          delta: "Hello",
        })
      ),
      "protocol-error"
    );

    assert.equal(
      observeRunEvent(
        ready,
        asChunk({
          type: "TEXT_MESSAGE_START",
          messageId: "msg-1",
          role: "assistant",
        })
      ),
      "accepted"
    );

    // Invalid delta shapes and wrong messageId
    for (const badDelta of [123, null, undefined, {}]) {
      assert.equal(
        observeRunEvent(
          ready,
          asChunk({
            type: "TEXT_MESSAGE_CONTENT",
            messageId: "msg-1",
            delta: badDelta,
          })
        ),
        "protocol-error"
      );
    }
    assert.equal(
      observeRunEvent(
        ready,
        asChunk({
          type: "TEXT_MESSAGE_CONTENT",
          messageId: "wrong",
          delta: "Hello",
        })
      ),
      "protocol-error"
    );
    assert.equal(
      observeRunEvent(
        ready,
        asChunk({
          type: "TEXT_MESSAGE_CONTENT",
          messageId: "msg-1",
          delta: "Hello",
        })
      ),
      "accepted"
    );

    // End allows missing sources.final (e.g. before RUN_ERROR)
    assert.equal(
      observeRunEvent(
        ready,
        asChunk({ type: "TEXT_MESSAGE_END", messageId: "msg-1" })
      ),
      "accepted"
    );
    assert.equal(ready.textEnded, true);
    assert.equal(ready.sourcesFinalSeen, undefined);

    // Content or second end after text end fails
    assert.equal(
      observeRunEvent(
        ready,
        asChunk({
          type: "TEXT_MESSAGE_CONTENT",
          messageId: "msg-1",
          delta: "Late",
        })
      ),
      "protocol-error"
    );
    assert.equal(
      observeRunEvent(
        ready,
        asChunk({ type: "TEXT_MESSAGE_END", messageId: "msg-1" })
      ),
      "protocol-error"
    );

    // RUN_ERROR after text end without sources.final is accepted
    assert.equal(
      observeRunEvent(
        ready,
        asChunk({
          type: "RUN_ERROR",
          code: "FINALIZATION_TIMEOUT",
          message: "Timed out while saving",
        })
      ),
      "accepted"
    );
    assert.deepEqual(ready.terminal, {
      type: "error",
      code: "FINALIZATION_TIMEOUT",
    });
  });

  it("validates RUN_FINISHED IDs, outcome, and completion prerequisites", () => {
    const completeRun = () =>
      makeRun({
        metadataSeen: true,
        citationsSeen: true,
        effort: "balanced",
        assistantMessageId: "msg-1",
        textContentSeen: true,
        sourcesFinalSeen: true,
        textEnded: true,
      });

    assert.equal(
      observeRunEvent(
        completeRun(),
        asChunk({
          type: "RUN_FINISHED",
          threadId: conversationId,
          runId: "wrong-run",
        })
      ),
      "protocol-error"
    );
    assert.equal(
      observeRunEvent(
        completeRun(),
        asChunk({
          type: "RUN_FINISHED",
          threadId: otherConversationId,
          runId: "run-1",
        })
      ),
      "protocol-error"
    );
    assert.equal(
      observeRunEvent(
        completeRun(),
        asChunk({
          type: "RUN_FINISHED",
          threadId: conversationId,
          runId: "run-1",
          outcome: { type: "interrupt" },
        })
      ),
      "protocol-error"
    );
    assert.equal(
      observeRunEvent(
        makeRun({
          metadataSeen: true,
          effort: "balanced",
          assistantMessageId: "msg-1",
          sourcesFinalSeen: true,
          textEnded: true,
        }),
        asChunk({
          type: "RUN_FINISHED",
          threadId: conversationId,
          runId: "run-1",
        })
      ),
      "protocol-error"
    );
  });
});

describe("classifyChatFailure", () => {
  it("classifies FINALIZATION_TIMEOUT as a timeout requiring history refresh", () => {
    for (const code of [
      "TTFT_TIMEOUT",
      "IDLE_TIMEOUT",
      "TOTAL_TIMEOUT",
      "FINALIZATION_TIMEOUT",
    ]) {
      const failure = classifyChatFailure({ code, streamStarted: true });
      assert.equal(failure.kind, "timeout");
      assert.equal(failure.reconcile, true);
    }
  });

  it("classifies only the exact nested HTTP 400 disabled Balanced response as effort-unavailable", () => {
    const exactError = new ApiError({
      message: BALANCED_DISABLED_BACKEND_MESSAGE,
      status: 400,
      statusText: "Bad Request",
      data: {
        success: false,
        error: { message: BALANCED_DISABLED_BACKEND_MESSAGE },
      },
    });
    assert.equal(isBalancedDisabledError(exactError), true);
    const classified = classifyChatFailure({
      error: exactError,
      streamStarted: false,
    });
    assert.equal(classified.kind, "effort-unavailable");
    assert.equal(classified.reconcile, false);

    const unrelated = [
      new ApiError({
        message: "Deep research mode is not enabled yet",
        status: 400,
        statusText: "Bad Request",
        data: {
          success: false,
          error: { message: "Deep research mode is not enabled yet" },
        },
      }),
      new ApiError({
        message: "User message content cannot be blank",
        status: 400,
        statusText: "Bad Request",
        data: {
          success: false,
          error: { message: "User message content cannot be blank" },
        },
      }),
      new ApiError({
        message: BALANCED_DISABLED_BACKEND_MESSAGE,
        status: 422,
        statusText: "Unprocessable Entity",
        data: {
          success: false,
          error: { message: BALANCED_DISABLED_BACKEND_MESSAGE },
        },
      }),
      new ApiError({
        message: BALANCED_DISABLED_BACKEND_MESSAGE,
        status: 400,
        statusText: "Bad Request",
        data: { message: BALANCED_DISABLED_BACKEND_MESSAGE },
      }),
      new ApiError({
        message: BALANCED_DISABLED_BACKEND_MESSAGE,
        status: 500,
        statusText: "Internal Server Error",
        data: {
          success: false,
          error: { message: BALANCED_DISABLED_BACKEND_MESSAGE },
        },
      }),
    ];
    for (const error of unrelated) {
      assert.equal(isBalancedDisabledError(error), false);
      assert.notEqual(
        classifyChatFailure({ error, streamStarted: false }).kind,
        "effort-unavailable"
      );
    }
  });
});
