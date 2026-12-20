import assert from "node:assert/strict";
import { it } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { conversationKeys } from "./keys";
import {
  changeProjectConversations,
  type ProjectConversations,
} from "./project-conversation-cache";

function chat(id: string) {
  return {
    id,
    title: id,
    knowledge_base_id: "a",
    created_at: "",
    updated_at: "",
  };
}

function page(ids: string[], cursor: string) {
  return {
    items: ids.map(chat),
    page_info: {
      page_size: 2,
      has_next_page: true,
      next_cursor: cursor,
      previous_cursor: null,
      has_previous_page: false,
    },
  };
}

const key = [...conversationKeys.pages("a"), 2];
const data = { pages: [page(["2", "1"], "older")], pageParams: [null] };

it("keeps a new chat when an older cursor request is in flight", async () => {
  const client = new QueryClient();
  client.setQueryData(key, data);
  const other = [...conversationKeys.pages("b"), 2];
  client.setQueryData(other, data);
  let requestSignal: AbortSignal | undefined;
  const request = client.fetchQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      requestSignal = signal;
      return data;
    },
  });
  changeProjectConversations(client, "a", { created: chat("3") });
  await request;
  assert.equal(requestSignal?.aborted, true);
  const cached = client.getQueryData<ProjectConversations>(key);
  assert.deepEqual(cached?.pages, [page(["3", "2", "1"], "older")]);
  assert.equal(client.getQueryData(other), data);
  client.clear();
});

it("only schedules a first-page backfill once cached rows cannot fill it", () => {
  const client = new QueryClient();
  client.setQueryData(key, {
    pages: [...data.pages, page(["0"], "oldest")],
    pageParams: [null, "older"],
  });
  changeProjectConversations(client, "a", { deletedId: "2" });
  assert.equal(client.getQueryState(key)?.isInvalidated, false);
  changeProjectConversations(client, "a", { deletedId: "1" });
  assert.equal(client.getQueryState(key)?.isInvalidated, true);
  const cached = client.getQueryData<ProjectConversations>(key);
  assert.deepEqual(cached?.pageParams, [null]);
  assert.deepEqual(cached?.pages[0]?.items, [chat("0")]);
  client.clear();
});
