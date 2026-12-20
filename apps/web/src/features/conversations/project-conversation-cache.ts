import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import { conversationKeys } from "./keys";
import type { Conversation, ConversationCursorPage } from "./types";

export type ProjectConversations = InfiniteData<ConversationCursorPage>;

type Change = { created: Conversation } | { deletedId: string };

export function changeProjectConversations(
  client: QueryClient,
  knowledgeBaseId: string,
  change: Change
) {
  const queryKey = conversationKeys.pages(knowledgeBaseId);
  const created = "created" in change ? change.created : undefined;
  const id = "deletedId" in change ? change.deletedId : change.created.id;

  // An in-flight infinite query would replace the edited pages with its old snapshot.
  void client.cancelQueries({ queryKey });
  for (const [key, data] of client.getQueriesData<ProjectConversations>({
    queryKey,
  })) {
    const first = data?.pages[0];
    if (!data || !first) {
      void client.invalidateQueries({ queryKey: key, exact: true });
      continue;
    }

    // Keep server cursors intact. The hook slices across page boundaries.
    const pages = data.pages.map((page, index) => {
      const items = page.items.filter((item) => item.id !== id);
      if (index === 0 && created) items.unshift(created);
      return { ...page, items };
    });

    // If fewer than one page remains, keep those rows visible while
    // refreshing just the first page.
    const count = pages.reduce((sum, page) => sum + page.items.length, 0);
    if (
      !created &&
      count < first.page_info.page_size &&
      pages.at(-1)?.page_info.has_next_page
    ) {
      client.setQueryData(key, {
        pages: [{ ...first, items: pages.flatMap((page) => page.items) }],
        pageParams: [null],
      });
      void client.invalidateQueries({ queryKey: key, exact: true });
    } else {
      client.setQueryData(key, { ...data, pages });
    }
  }
}
