import {
  limitPages,
  pageSlot,
  restoreSlot,
  type CursorPageSlot,
} from "@/lib/cursor-pages";
import { listMessages } from "./api";
import type { FeedbackRating, Message } from "./types";

const PAGE_SIZE = 15;
export const HISTORY_PAGE_BUDGET = 5;

export interface ChatHistory {
  recent: Message[];
  pages: CursorPageSlot<Message>[];
  nextCursor: string | null;
}

export async function fetchHistoryPage(
  conversationId: string,
  signal: AbortSignal,
  after?: string
) {
  const { items, page_info } = await listMessages(conversationId, {
    pageSize: PAGE_SIZE,
    signal,
    after,
  });
  const nextCursor = page_info.next_cursor;
  if (
    page_info.has_next_page !== Boolean(nextCursor) ||
    (nextCursor && (nextCursor === after || !items.length))
  ) {
    throw new Error("Invalid message history cursor");
  }
  return { messages: [...items].reverse(), nextCursor };
}

type HistoryPage = Awaited<ReturnType<typeof fetchHistoryPage>>;

// Keep the live page separate. Only merge snapshots that share a boundary.
export function refreshHistory(
  page: HistoryPage,
  previous?: ChatHistory,
  visible: ReadonlySet<string> = new Set()
): ChatHistory {
  const first = page.messages[0];
  if (previous && first && page.nextCursor) {
    const overlap = previous.recent.findIndex(
      (message) => message.id === first.id
    );
    if (overlap === 0) return { ...previous, recent: page.messages };
    if (overlap > 0) {
      const shifted = previous.recent.slice(0, overlap);
      const pages = previous.pages.slice();
      // Pack short reply shifts together so a long session doesn't keep a
      // separate cursor for every two messages.
      const tail = pages.at(-1)?.items;
      if (tail && tail.length + shifted.length <= PAGE_SIZE) {
        pages.pop();
        shifted.unshift(...tail);
      }
      pages.push(pageSlot(page.nextCursor, shifted));
      return {
        recent: page.messages,
        pages: limitPages(
          pages,
          HISTORY_PAGE_BUDGET,
          visible,
          pages.length - 1
        ),
        nextCursor: previous.nextCursor,
      };
    }
  }
  return { recent: page.messages, pages: [], nextCursor: page.nextCursor };
}

export function applyHistoryPage(
  history: ChatHistory,
  cursor: string,
  page: HistoryPage,
  visible: ReadonlySet<string>
): ChatHistory {
  const pages = history.pages.slice();
  if (cursor === history.nextCursor) {
    if (!page.messages.length) return { ...history, nextCursor: null };
    pages.unshift(pageSlot(cursor, page.messages));
    return {
      ...history,
      pages: limitPages(pages, HISTORY_PAGE_BUDGET, visible, 0),
      nextCursor: page.nextCursor,
    };
  }
  const index = pages.findIndex(
    (slot) => slot.cursor === cursor && !slot.items
  );
  const slot = pages[index];
  if (!slot || !slot.ids.some((id) => visible.has(id))) return history;
  pages[index] = restoreSlot(slot, page.messages);
  return {
    ...history,
    pages: limitPages(pages, HISTORY_PAGE_BUDGET, visible, index),
  };
}

export function updateHistoryFeedback(
  history: ChatHistory,
  messageId: string,
  feedback: FeedbackRating | null
): ChatHistory {
  function update(messages: Message[]) {
    const index = messages.findIndex((message) => message.id === messageId);
    const message = messages[index];
    if (!message || message.feedback === feedback) return messages;
    const changed = messages.slice();
    changed[index] = { ...message, feedback };
    return changed;
  }
  if (history.recent.some((m) => m.id === messageId)) {
    const recent = update(history.recent);
    return recent === history.recent ? history : { ...history, recent };
  }
  const index = history.pages.findIndex(
    (page) => page.items && page.ids.includes(messageId)
  );
  const slot = history.pages[index];
  if (!slot?.items) return history;
  const items = update(slot.items);
  if (items === slot.items) return history;
  const pages = history.pages.slice();
  pages[index] = { ...slot, items };
  return { ...history, pages };
}
