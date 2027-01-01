import assert from "node:assert/strict";
import { it } from "node:test";
import {
  observeCustomEvent,
  observeRunEvent,
  type AgUiRunFence,
  type ChatStreamChunk,
} from "./ag-ui-protocol";

it("preserves live citations and normalizes both final source formats", () => {
  const run: AgUiRunFence = {
    conversationId: "11111111-1111-4111-8111-111111111111",
    epoch: 1,
    phase: "active",
    runId: "run-1",
    metadataSeen: false,
    citationsSeen: false,
  };
  const source = {
    citation: 1,
    document_name: "Guide",
    chunk_index: 0,
    score: 0.8,
  };
  const batch = { sources: [source] };
  assert.equal(
    observeCustomEvent(run, "citations", batch).type,
    "protocol-error"
  );
  observeCustomEvent(run, "metadata", {
    conversationId: run.conversationId,
    sourceCount: 1,
  });
  assert.equal(
    observeCustomEvent(run, "citations", { sources: [] }).type,
    "protocol-error"
  );
  assert.deepEqual(observeCustomEvent(run, "citations", batch), {
    type: "citations",
    sources: [source],
  });
  assert.equal(
    observeRunEvent(run, {
      type: "TEXT_MESSAGE_START",
      messageId: "msg-1",
      role: "assistant",
    } as ChatStreamChunk),
    "accepted"
  );
  assert.equal(
    observeRunEvent(run, {
      type: "TEXT_MESSAGE_CONTENT",
      messageId: "msg-1",
      delta: "Answer [1].",
    } as ChatStreamChunk),
    "accepted"
  );
  const final = observeCustomEvent(run, "sources.final", {
    sources: [
      {
        citation: 1,
        documentName: "Guide",
        chunkIndex: 0,
        score: 0.8,
        isCited: true,
      },
      { ...source, citation: 2, is_cited: false },
    ],
  });
  assert.equal(final.type, "sources.final");
  assert.deepEqual(
    final.sources.map((s) => [s.citation, s.document_name, s.is_cited]),
    [
      [1, "Guide", true],
      [2, "Guide", false],
    ]
  );
});

it("accepts 0, null, and missing scores and rejects malformed values", () => {
  const baseRun = (citationsSeen: boolean): AgUiRunFence => ({
    conversationId: "11111111-1111-4111-8111-111111111111",
    epoch: 1,
    phase: "active",
    runId: "run-2",
    metadataSeen: true,
    sourceCount: 3,
    citationsSeen,
    ...(citationsSeen
      ? { assistantMessageId: "msg-2", textContentSeen: true }
      : {}),
  });

  const citations = observeCustomEvent(baseRun(false), "citations", {
    sources: [
      { citation: 1, document_name: "Zero", chunk_index: 0, score: 0 },
      { citation: 2, document_name: "Null", chunk_index: 1, score: null },
      { citation: 3, document_name: "Missing", chunk_index: 2 },
    ],
  });
  assert.equal(citations.type, "citations");
  assert.deepEqual(
    citations.sources.map((s) => s.score),
    [0, null, undefined]
  );

  const final = observeCustomEvent(baseRun(true), "sources.final", {
    sources: [
      {
        citation: 1,
        documentName: "Zero",
        chunkIndex: 0,
        score: 0,
        isCited: true,
      },
      {
        citation: 2,
        documentName: "Null",
        chunkIndex: 1,
        score: null,
        isCited: true,
      },
      { citation: 3, document_name: "Missing", chunk_index: 2, is_cited: true },
    ],
  });
  assert.equal(final.type, "sources.final");
  assert.deepEqual(
    final.sources.map((s) => s.score),
    [0, null, null]
  );

  for (const score of ["0.8", Number.NaN, Infinity]) {
    const citRun = { ...baseRun(false), sourceCount: 1 };
    const finalRun = { ...baseRun(true), sourceCount: 1 };
    assert.equal(
      observeCustomEvent(citRun, "citations", {
        sources: [{ citation: 1, document_name: "Bad", chunk_index: 0, score }],
      }).type,
      "protocol-error"
    );
    assert.equal(
      observeCustomEvent(finalRun, "sources.final", {
        sources: [
          {
            citation: 1,
            documentName: "Bad",
            chunkIndex: 0,
            score,
            isCited: true,
          },
        ],
      }).type,
      "protocol-error"
    );
  }
});
