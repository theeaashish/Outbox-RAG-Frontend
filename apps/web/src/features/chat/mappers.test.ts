import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { UIMessage } from "@tanstack/ai-react";
import { mapUiMessagesToChatMessages } from "./mappers";

function assistant(id: string, content: string): UIMessage {
  return { id, role: "assistant", parts: [{ type: "text", content }] };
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
      historyByMessageId: new Map(),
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
      historyByMessageId: new Map(),
    });
    assert.equal(mapped[0]?.status, "streaming");
  });
});
