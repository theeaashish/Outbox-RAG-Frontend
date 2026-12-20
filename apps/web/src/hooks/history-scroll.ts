// An initially visible top edge must never drain the history cursor.
export function observeHistoryScroll(
  el: HTMLElement,
  requestPage: () => void,
  threshold = 160
) {
  let previous = el.scrollTop;
  let touchY = 0;
  const scroll = () => {
    const top = el.scrollTop;
    // Row measurement or a taller viewport can clamp the offset upward
    // while the reader is still at the bottom. This isn't a page request.
    const atEnd = top + el.clientHeight >= el.scrollHeight - 1;
    if (!atEnd && top < previous && top <= threshold) requestPage();
    previous = top;
  };

  // At the boundary (including short transcripts), scrolling may emit no scroll event.
  const wheel = (event: WheelEvent) => {
    if (el.scrollTop <= 0 && event.deltaY < 0 && !event.ctrlKey) requestPage();
  };
  const touchStart = (event: TouchEvent) => {
    touchY = event.touches[0]?.clientY ?? 0;
  };
  const touchMove = (event: TouchEvent) => {
    if (event.touches.length !== 1) return;
    const y = event.touches[0]!.clientY;
    if (el.scrollTop <= 0 && y - touchY > 12) {
      touchY = Infinity;
      requestPage();
    }
  };
  const key = (event: KeyboardEvent) => {
    if (
      event.target !== el ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    if (el.scrollTop <= 0 && ["ArrowUp", "PageUp", "Home"].includes(event.key))
      requestPage();
  };

  el.addEventListener("scroll", scroll, { passive: true });
  el.addEventListener("wheel", wheel, { passive: true });
  el.addEventListener("touchstart", touchStart, { passive: true });
  el.addEventListener("touchmove", touchMove, { passive: true });
  el.addEventListener("keydown", key);
  return () => {
    el.removeEventListener("scroll", scroll);
    el.removeEventListener("wheel", wheel);
    el.removeEventListener("touchstart", touchStart);
    el.removeEventListener("touchmove", touchMove);
    el.removeEventListener("keydown", key);
  };
}
