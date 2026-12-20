import assert from "node:assert/strict";
import { it } from "node:test";
import { observeHistoryScroll } from "./history-scroll";

it("loads only on upward scrolling near the top and ignores prepend repositioning", () => {
  const el = Object.assign(new EventTarget(), { scrollTop: 0 });
  let requests = 0;
  const dispose = observeHistoryScroll(el as HTMLElement, () => requests++);
  function scroll(top: number) {
    el.scrollTop = top;
    el.dispatchEvent(new Event("scroll"));
  }
  scroll(0);
  scroll(1000);
  scroll(400);
  assert.equal(requests, 0);
  scroll(120);
  assert.equal(requests, 1);
  scroll(900);
  assert.equal(requests, 1);
  scroll(0);
  assert.equal(requests, 2);
  dispose();
  scroll(900);
  scroll(0);
  assert.equal(requests, 2);
});

it("allows a short first page to request history only after upward input", () => {
  const el = Object.assign(new EventTarget(), { scrollTop: 0 });
  let requests = 0;
  const dispose = observeHistoryScroll(el as HTMLElement, () => requests++);
  function emit(type: string, data: object) {
    el.dispatchEvent(Object.assign(new Event(type), data));
  }
  emit("wheel", { deltaY: 10 });
  emit("keydown", { key: "PageDown" });
  assert.equal(requests, 0);
  emit("wheel", { deltaY: -10 });
  emit("keydown", { key: "PageUp" });
  emit("touchstart", { touches: [{ clientY: 10 }] });
  emit("touchmove", { touches: [{ clientY: 30 }] });
  emit("touchmove", { touches: [{ clientY: 45 }] });
  assert.equal(requests, 3);
  dispose();
});

it("respects a custom loading threshold", () => {
  const el = Object.assign(new EventTarget(), { scrollTop: 200 });
  let requests = 0;
  const dispose = observeHistoryScroll(el as HTMLElement, () => requests++, 50);
  el.scrollTop = 100;
  el.dispatchEvent(new Event("scroll"));
  assert.equal(requests, 0);
  el.scrollTop = 50;
  el.dispatchEvent(new Event("scroll"));
  assert.equal(requests, 1);
  dispose();
});

it("ignores shortcut keys, child controls and handled key presses", () => {
  const el = Object.assign(new EventTarget(), { scrollTop: 0 });
  let requests = 0;
  const dispose = observeHistoryScroll(el as HTMLElement, () => requests++);
  const key = () =>
    Object.assign(new Event("keydown", { cancelable: true }), { key: "Home" });
  for (const modifier of ["altKey", "ctrlKey", "metaKey", "shiftKey"]) {
    el.dispatchEvent(Object.assign(key(), { [modifier]: true }));
  }
  const handled = key();
  handled.preventDefault();
  el.dispatchEvent(handled);
  const bubbled = key();
  Object.defineProperty(bubbled, "target", { value: new EventTarget() });
  el.dispatchEvent(bubbled);
  assert.equal(requests, 0);
  el.dispatchEvent(key());
  assert.equal(requests, 1);
  dispose();
});

it("ignores upward corrections from layout changes at the bottom", () => {
  const el = Object.assign(new EventTarget(), {
    scrollTop: 250,
    scrollHeight: 850,
    clientHeight: 600,
  });
  let requests = 0;
  const dispose = observeHistoryScroll(el as HTMLElement, () => requests++);
  el.clientHeight = 750;
  el.scrollTop = 100;
  el.dispatchEvent(new Event("scroll"));
  assert.equal(requests, 0);
  el.scrollTop = 50;
  el.dispatchEvent(new Event("scroll"));
  assert.equal(requests, 1);
  dispose();
});
