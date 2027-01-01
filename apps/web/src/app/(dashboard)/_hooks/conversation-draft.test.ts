import assert from "node:assert/strict";
import { it } from "node:test";
import { createConversationDraftStore } from "./conversation-draft";

it("recovers only the latest rejected question after a remount", () => {
  const draft = createConversationDraftStore();
  const recoverFirst = draft.beginSubmission("First question", false);
  recoverFirst();
  assert.equal(draft.getSnapshot(), "First question");

  draft.setValue("Edited question");
  const recoverEdit = draft.beginSubmission(draft.getSnapshot(), true);
  assert.equal(draft.getSnapshot(), "");
  recoverFirst();
  assert.equal(draft.getSnapshot(), "");
  recoverEdit();
  assert.equal(draft.getSnapshot(), "Edited question");
});

it("keeps edits made while a send, first turn or retry is pending", () => {
  for (const fromEditor of [true, false]) {
    const draft = createConversationDraftStore();
    const recover = draft.beginSubmission("Question", fromEditor);
    draft.setValue("New draft");
    recover();
    assert.equal(draft.getSnapshot(), "New draft");
    draft.setValue("");
    recover();
    assert.equal(draft.getSnapshot(), "");
  }
});

it("retry leaves an existing draft alone", () => {
  const draft = createConversationDraftStore();
  draft.setValue("Keep my draft");
  const recover = draft.beginSubmission("Old question", false);
  assert.equal(draft.getSnapshot(), "Keep my draft");
  recover();
  assert.equal(draft.getSnapshot(), "Keep my draft");
});
