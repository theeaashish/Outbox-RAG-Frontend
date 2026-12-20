import type { EvictedRow } from "@/lib/cursor-pages";
import type { ChatMessage } from "@/features/chat";

/** Walk backward across the page boundary without copying the transcript. */
export function latestAssistantTurn(
  recent: readonly ChatMessage[],
  older: readonly (ChatMessage | EvictedRow)[]
) {
  let assistant: ChatMessage | undefined;
  for (const page of [recent, older]) {
    for (let index = page.length - 1; index >= 0; index--) {
      const message = page[index];
      if (!message) continue;
      if ("evictedCursor" in message)
        return { id: assistant?.id, prompt: null };
      if (!assistant && message.role === "assistant") {
        assistant = message;
        if (message.status === "streaming" || !message.content.trim())
          return { id: message.id, prompt: null };
      } else if (assistant && message.role === "user") {
        return {
          id: assistant.id,
          prompt: message.content.trim() ? message.content : null,
        };
      }
    }
  }
  return { id: assistant?.id, prompt: null };
}
