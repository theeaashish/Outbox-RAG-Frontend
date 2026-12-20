import type { ConversationCursorPage } from "./types";

export function checkedConversationPage(
  page: ConversationCursorPage,
  pageParam: string | null
) {
  const { next_cursor, has_next_page } = page.page_info;
  if (
    has_next_page !== Boolean(next_cursor) ||
    (next_cursor && (!page.items.length || next_cursor === pageParam))
  ) {
    throw new Error("Invalid conversation cursor");
  }
  return page;
}
