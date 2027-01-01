import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { UIMessage } from "@tanstack/ai-react";
import { messagesAfterHistory, mapUiMessagesToChatMessages } from "./mappers";

function assistant(id: string, content: string): UIMessage {
  return {
    id,
    role: "assistant",
    parts: [{ type: "text", content }],
    createdAt: new Date("2026-12-27T12:00:00.000Z"),
  };
}

describe("assistant message settlement", () => {
  it("keeps every new assistant message provisional until history settles", () => {
    const messages = [
      assistant("previous", "Saved answer"),
      assistant("first", "First generated message"),
      assistant("second", "Second generated message"),
    ];
    const options = {
      activeAssistantId: "second",
      activeSources: [],
      savedMessages: new Map(),
    };

    const pending = mapUiMessagesToChatMessages(messages, "conversation", {
      ...options,
      committedMessageIds: new Set(["previous"]),
    });
    assert.deepEqual(
      pending.map(({ status }) => status),
      ["complete", "streaming", "streaming"]
    );

    const settled = mapUiMessagesToChatMessages(messages, "conversation", {
      ...options,
      activeAssistantId: null,
    });
    assert.ok(settled.every(({ status }) => status === "complete"));
  });

  it("keeps the current typing placeholder during an active turn", () => {
    const messages = [assistant("provisional", "")];
    const mapped = mapUiMessagesToChatMessages(messages, "conversation", {
      activeAssistantId: null,
      activeSources: [],
      committedMessageIds: new Set(),
      savedMessages: new Map(),
    });
    assert.equal(mapped[0]?.status, "streaming");
  });

  it("suppresses the empty assistant placeholder when requested without hiding content", () => {
    const empty = mapUiMessagesToChatMessages(
      [assistant("provisional", "")],
      "conversation",
      {
        activeAssistantId: "provisional",
        activeSources: [],
        committedMessageIds: new Set(),
        savedMessages: new Map(),
        suppressEmptyPlaceholder: true,
      }
    );
    assert.deepEqual(empty, []);

    const streamingWithText = mapUiMessagesToChatMessages(
      [assistant("provisional", "Partial answer")],
      "conversation",
      {
        activeAssistantId: "provisional",
        activeSources: [],
        committedMessageIds: new Set(),
        savedMessages: new Map(),
        suppressEmptyPlaceholder: true,
      }
    );
    assert.equal(streamingWithText.length, 1);
    assert.equal(streamingWithText[0]?.content, "Partial answer");
    assert.equal(streamingWithText[0]?.status, "streaming");
  });
});

it("renders each reply once while the live window catches up to the cache", () => {
  const render = (ids: string[]) =>
    mapUiMessagesToChatMessages(
      ids.map((id) => assistant(id, id)),
      "conversation",
      {
        activeAssistantId: null,
        activeSources: [],
        savedMessages: new Map(),
      }
    );
  const older = render(["1", "2", "3"]);
  const pending = render(["2", "3", "4", "5"]);
  const settled = render(["4", "5"]);
  assert.deepEqual(messagesAfterHistory(pending, older), settled);
  assert.equal(messagesAfterHistory(settled, older), settled);
  assert.equal(messagesAfterHistory(pending, []), pending);
});

it("reuses saved messages while streaming and keeps provisional content live", () => {
  const saved = {
    id: "old",
    role: "assistant" as const,
    content: "saved",
    sources: [],
    createdAt: "",
  };
  const [old, live] = mapUiMessagesToChatMessages(
    [assistant("old", "saved"), assistant("new", "partial")],
    "chat",
    {
      savedMessages: new Map([
        ["old", saved],
        ["new", { ...saved, id: "new" }],
      ]),
      committedMessageIds: new Set(["old"]),
      activeAssistantId: "new",
      activeSources: [],
    }
  );
  assert.equal(old, saved);
  assert.equal(live?.content, "partial");
  assert.equal(live?.status, "streaming");
});
