import assert from "node:assert/strict";
import { it } from "node:test";
import { observeCustomEvent, type AgUiRunFence } from "./ag-ui-protocol";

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
