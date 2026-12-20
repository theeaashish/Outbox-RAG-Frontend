import assert from "node:assert/strict";
import { it } from "node:test";
import type { ChatMessage } from "@/features/chat";
import { latestAssistantTurn } from "./assistant-turn";

const user: ChatMessage = {
  id: "1",
  role: "user",
  content: "Question",
  createdAt: "",
  sources: [],
};
const reply: ChatMessage = {
  ...user,
  id: "2",
  role: "assistant",
  content: "Answer",
};

it("finds retry prompts across the older page boundary", () => {
  const expected = { id: reply.id, prompt: user.content };
  assert.deepEqual(latestAssistantTurn([reply], [user]), expected);
  assert.deepEqual(
    latestAssistantTurn([{ ...user, id: "3" }], [user, reply]),
    expected
  );
  assert.deepEqual(latestAssistantTurn([reply], []), {
    id: reply.id,
    prompt: null,
  });
});

it("never visits older pages for streaming tokens", () => {
  const older = new Proxy<ChatMessage[]>([], {
    get() {
      throw new Error("accessed older history");
    },
  });
  assert.deepEqual(
    latestAssistantTurn([{ ...reply, status: "streaming" }], older),
    { id: reply.id, prompt: null }
  );
});
