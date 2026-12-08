import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createPlaybackClock } from "./playback-clock";

function createTestClock() {
  let time = 100;
  let nextId = 0;
  const tasks = new Map<number, { run: () => void; due: number }>();
  const schedule = (run: () => void, delay: number) => {
    const id = ++nextId;
    tasks.set(id, { run, due: time + delay });
    return id;
  };
  const cancel = (id: number) => {
    tasks.delete(id);
  };

  const playback = createPlaybackClock({
    now: () => time,
    raf: (run) => schedule(() => run(time), 16),
    cancelRaf: cancel,
    timeout: schedule,
    clearTimeout: cancel,
  });

  return {
    playback,
    pending: () => tasks.size,
    advance(ms: number) {
      time += ms;
      for (const [id, task] of tasks) {
        if (task.due > time) continue;
        tasks.delete(id);
        task.run();
      }
    },
  };
}

describe("stage playback clock", () => {
  it("resumes a pending wait with only its remaining duration", () => {
    const { playback, pending, advance } = createTestClock();
    let completed = 0;
    playback.wait(() => completed++, 80);
    advance(30);
    playback.setPaused(true);
    assert.equal(pending(), 0);

    advance(500);
    assert.equal(playback.now(), 130);
    assert.equal(completed, 0);

    playback.setPaused(false);
    advance(49);
    assert.equal(completed, 0);
    advance(1);
    assert.equal(playback.now(), 180);
    assert.equal(completed, 1);
    playback.setPaused(true);
    playback.setPaused(false);
    assert.equal(pending(), 0);
  });

  it("resumes pending frames and drops work canceled during a pause", () => {
    const { playback, pending, advance } = createTestClock();
    let framed = false;
    playback.frame(() => {
      framed = true;
    });
    const cancel = playback.wait(() => assert.fail("canceled wait ran"), 100);
    playback.setPaused(true);
    assert.equal(pending(), 0);
    cancel();
    advance(200);
    assert.equal(framed, false);

    playback.setPaused(false);
    assert.equal(pending(), 1);
    advance(16);
    assert.equal(framed, true);
    advance(100);
    assert.equal(pending(), 0);
  });
});
