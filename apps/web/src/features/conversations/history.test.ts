import assert from "node:assert/strict";
import { it } from "node:test";
import {
  applyHistoryPage,
  HISTORY_PAGE_BUDGET,
  fetchHistoryPage,
  refreshHistory,
  updateHistoryFeedback,
} from "./history";
import { pageSlot, mapPageRows, limitPages } from "@/lib/cursor-pages";
import type { Message } from "./types";

function message(id: number): Message {
  return {
    id: String(id),
    role: "user",
    content: "x".repeat(1024),
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    sources: [],
    feedback: null,
  };
}

it("requests one page per action even with 10,000 messages", async () => {
  const original = globalThis.fetch;
  const requests: URL[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = new URL(
      input instanceof Request ? input.url : String(input),
      "http://localhost"
    );
    requests.push(url);
    const count = Number(url.searchParams.get("page_size"));
    const end = url.searchParams.get("after") ? 9985 : 10000;
    return Response.json({
      items: Array.from({ length: count }, (_, i) => message(end - i)),
      page_info: {
        has_next_page: true,
        next_cursor: "cursor-" + (end - count),
      },
    });
  }) as typeof fetch;
  try {
    const signal = new AbortController().signal;
    const first = await fetchHistoryPage("example", signal);
    assert.equal(requests.length, 1);
    assert.equal(requests[0]?.searchParams.has("after"), false);
    assert.equal(first.messages.length, 15);
    assert.equal(first.messages[0]?.id, "9986");
    assert.equal(first.messages.at(-1)?.id, "10000");
    const older = await fetchHistoryPage("example", signal, first.nextCursor!);
    assert.equal(requests.length, 2);
    assert.equal(requests[1]?.searchParams.get("after"), "cursor-9985");
    assert.equal(older.messages.length, 15);
    assert.equal(older.messages[0]?.id, "9971");
    assert.equal(older.messages.at(-1)?.id, "9985");
  } finally {
    globalThis.fetch = original;
  }
});

it("retains earlier messages across replies and resets on a snapshot gap", () => {
  const previous = {
    pages: [pageSlot("1", [message(1)])],
    recent: [message(2), message(3)],
    nextCursor: "old",
  };
  const updated = refreshHistory(
    { messages: [message(3), message(4)], nextCursor: "new" },
    previous
  );
  assert.deepEqual(
    updated.pages.flatMap((p) => p.ids),
    ["1", "2"]
  );
  assert.equal(updated.nextCursor, "old");
  const reset = refreshHistory(
    { messages: [message(7), message(8)], nextCursor: "fresh" },
    updated
  );
  assert.deepEqual(reset.pages, []);
  assert.equal(reset.nextCursor, "fresh");
});

it("keeps pagination exhausted after a reply shifts the newest page", () => {
  const updated = refreshHistory(
    { messages: [message(3), message(4)], nextCursor: "new" },
    {
      pages: [pageSlot("1", [message(1)])],
      recent: [message(2), message(3)],
      nextCursor: null,
    }
  );
  assert.equal(updated.nextCursor, null);
  assert.deepEqual(
    [
      ...updated.pages.flatMap((p) => p.ids),
      ...updated.recent.map((m) => m.id),
    ],
    ["1", "2", "3", "4"]
  );
});

it("rates a recent reply without reading older messages", () => {
  const pages = new Proxy([pageSlot("older", [message(1)])], {
    get() {
      throw new Error("scanned older messages");
    },
  });
  const history = {
    recent: [message(2), message(3)],
    pages,
    nextCursor: "more",
  };
  const updated = updateHistoryFeedback(history, "3", "up");
  assert.equal(updated.pages, pages);
  assert.equal(updated.recent[0], history.recent[0]);
  assert.equal(updated.recent[1]?.feedback, "up");
  assert.equal(history.recent[1]?.feedback, null);
  assert.equal(updateHistoryFeedback(updated, "3", "up"), updated);
});

it("preserves the live page for older ratings and ignores missing messages", () => {
  const history = {
    recent: [message(3)],
    pages: [pageSlot("1", [message(1), message(2)])],
    nextCursor: null,
  };
  const updated = updateHistoryFeedback(history, "1", "down");
  assert.equal(updated.recent, history.recent);
  assert.equal(updated.pages[0]?.items?.[0]?.feedback, "down");
  assert.equal(updated.pages[0]?.items?.[1], history.pages[0]?.items?.[1]);
  assert.equal(updateHistoryFeedback(updated, "missing", "up"), updated);
  assert.deepEqual(updateHistoryFeedback(updated, "1", null), history);
});

function batch(end: number) {
  return {
    messages: Array.from({ length: 15 }, (_, i) => message(end - 14 + i)),
    nextCursor: end > 15 ? String(end - 15) : null,
  };
}

it("bounds payloads over 100 pages and restores both directions without moving IDs or the oldest cursor", () => {
  let history = refreshHistory(batch(1515));
  const recent = history.recent;
  for (let end = 1500; end > 0; end -= 15) {
    history = applyHistoryPage(history, String(end), batch(end), new Set());
    assert.ok(
      history.pages.filter((p) => p.items).length <= HISTORY_PAGE_BUDGET
    );
  }
  assert.equal(history.pages.at(-1)?.items, null);
  const ids = history.pages.flatMap((p) => p.ids);
  assert.equal(new Set(ids).size, 1500);
  for (const end of [1500, 1485, 1470, 1455, 1440, 15]) {
    history = applyHistoryPage(
      history,
      String(end),
      batch(end),
      new Set([String(end)])
    );
    assert.deepEqual(
      history.pages.find((p) => p.cursor === String(end))?.items,
      batch(end).messages
    );
    assert.equal(history.recent, recent);
    assert.equal(history.nextCursor, null);
    assert.deepEqual(
      history.pages.flatMap((p) => p.ids),
      ids
    );
    const rows = mapPageRows(history.pages, (m) => m);
    assert.equal(
      rows.filter((row) => "content" in row).length,
      HISTORY_PAGE_BUDGET * 15
    );
  }
});

it("restores a partial page after settlement and ignores obsolete or mismatched responses", () => {
  let history = refreshHistory(batch(150));
  history = refreshHistory(batch(152), history);
  history = refreshHistory(batch(154), history);
  const cursor = history.pages[0]!.cursor;
  assert.deepEqual(history.pages[0]!.ids, ["136", "137", "138", "139"]);
  for (let end = 135; end >= 15; end -= 15) {
    history = applyHistoryPage(history, String(end), batch(end), new Set());
  }
  const visible = new Set(["138"]);
  history = refreshHistory(batch(156), history, visible);
  assert.equal(history.pages.find((p) => p.cursor === cursor)?.items, null);
  assert.equal(
    applyHistoryPage(history, cursor, batch(139), new Set()),
    history
  );
  assert.throws(
    () => applyHistoryPage(history, cursor, batch(138), visible),
    /no longer matches/
  );
  const restored = applyHistoryPage(history, cursor, batch(139), visible);
  assert.deepEqual(
    restored.pages.find((p) => p.cursor === cursor)?.items?.map((m) => m.id),
    ["136", "137", "138", "139"]
  );
  assert.equal(restored.recent, history.recent);
  assert.equal(restored.nextCursor, null);
});

it("protects mounted rows when the viewport temporarily exceeds the cache budget", () => {
  const pages = [1, 2, 3].map((n) => pageSlot(String(n), [message(n)]));
  const allVisible = new Set(["1", "2", "3"]);
  assert.equal(limitPages(pages, 2, allVisible, 0), pages);
  const trimmed = limitPages(pages, 2, new Set(["1", "3"]), 2);
  assert.equal(trimmed[1]?.items, null);
  assert.equal(trimmed[0], pages[0]);
  assert.equal(trimmed[2], pages[2]);
});
