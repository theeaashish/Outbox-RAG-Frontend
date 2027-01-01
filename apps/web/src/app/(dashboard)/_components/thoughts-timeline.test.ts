import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyThoughtsProgressEvent,
  createThoughtsTimeline,
  settleThoughtsTimeline,
  type BalancedProgressEvent,
  type ThoughtsSearchItem,
} from "@/features/chat";
import {
  getSearchActivityLabel,
  getSearchOutcomeLabel,
  getThoughtsHeaderLabel,
  getThoughtsLiveAnnouncement,
  getThoughtsStepLabel,
} from "./thoughts-timeline";

function applyAll(runId: string, events: readonly BalancedProgressEvent[]) {
  let timeline = createThoughtsTimeline(runId);
  for (const event of events) {
    timeline = applyThoughtsProgressEvent(timeline, event);
  }
  return timeline;
}

describe("thoughts-timeline helpers", () => {
  it("labels active stages, completion, stop, and failure clearly", () => {
    const planning = applyAll("r1", [
      { type: "STEP_STARTED", stepName: "planning" },
    ]);
    assert.equal(getThoughtsHeaderLabel(planning), "Planning the search");
    assert.equal(getThoughtsLiveAnnouncement(planning), "Planning the search");

    const retrieving = applyAll("r1", [
      { type: "STEP_STARTED", stepName: "planning" },
      { type: "STEP_FINISHED", stepName: "planning" },
      { type: "STEP_STARTED", stepName: "retrieving" },
    ]);
    assert.equal(getThoughtsHeaderLabel(retrieving), "Searching sources");

    const refining = applyAll("r1", [
      { type: "STEP_STARTED", stepName: "refining" },
    ]);
    assert.equal(getThoughtsHeaderLabel(refining), "Checking the results");

    const synthesizing = applyAll("r1", [
      { type: "STEP_STARTED", stepName: "synthesizing" },
    ]);
    assert.equal(getThoughtsHeaderLabel(synthesizing), "Writing the answer");

    assert.equal(
      getThoughtsHeaderLabel(settleThoughtsTimeline(synthesizing, "completed")),
      "Thoughts"
    );
    assert.equal(
      getThoughtsLiveAnnouncement(
        settleThoughtsTimeline(synthesizing, "completed")
      ),
      "Thoughts complete"
    );
    assert.equal(
      getThoughtsHeaderLabel(settleThoughtsTimeline(planning, "stopped")),
      "Stopped"
    );
    assert.equal(
      getThoughtsHeaderLabel(settleThoughtsTimeline(planning, "error"), {
        kind: "timeout",
        message: "The response timed out. Please try again.",
        reconcile: true,
      }),
      "The response timed out. Please try again."
    );
  });

  it("distinguishes first and second retrieval passes", () => {
    const refined = applyAll("r2", [
      { type: "STEP_STARTED", stepName: "retrieving" },
      { type: "STEP_FINISHED", stepName: "retrieving" },
      { type: "STEP_STARTED", stepName: "refining" },
      { type: "STEP_FINISHED", stepName: "refining" },
      { type: "STEP_STARTED", stepName: "retrieving" },
    ]);
    assert.equal(refined.steps.length, 3);
    assert.equal(getThoughtsStepLabel(refined.steps[0]!), "Searching sources");
    assert.equal(
      getThoughtsStepLabel(refined.steps[1]!),
      "Checking the results"
    );
    assert.equal(getThoughtsStepLabel(refined.steps[2]!), "Follow-up search");
    assert.equal(getThoughtsHeaderLabel(refined), "Follow-up search");
  });

  it("formats search outcomes accurately without inferring totals", () => {
    const base: ThoughtsSearchItem = {
      kind: "search",
      id: "tc-1",
      argsClosed: true,
      status: "running",
      documents: [],
    };
    assert.equal(getSearchActivityLabel("running"), "Searching sources");
    assert.equal(getSearchOutcomeLabel(base), "Searching…");

    assert.equal(
      getSearchOutcomeLabel({ ...base, status: "ok", matches: 0 }),
      "No matches"
    );
    assert.equal(
      getSearchOutcomeLabel({
        ...base,
        status: "ok",
        matches: 1,
        documents: ["orders_api.md"],
      }),
      "1 match"
    );
    assert.equal(
      getSearchOutcomeLabel({
        ...base,
        status: "ok",
        matches: 6,
        documents: ["a.md", "b.md"],
      }),
      "6 matches"
    );
    assert.equal(getSearchActivityLabel("error"), "Search unavailable");
    assert.equal(
      getSearchOutcomeLabel({
        ...base,
        status: "error",
        errorCode: "search_unavailable",
      }),
      "Search unavailable"
    );
    assert.equal(
      getSearchOutcomeLabel({ ...base, status: "stopped" }),
      "Stopped"
    );
  });
});
