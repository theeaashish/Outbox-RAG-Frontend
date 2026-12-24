import { useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConversationTranscript } from "@/app/(dashboard)/_components/transcript";
import { useChatScroll } from "@/app/(dashboard)/_hooks/use-chat-scroll";
import { useConversationChatHistory } from "@/features/conversations";
import type { ChatMessage } from "@/features/chat";
import { mapSavedMessage } from "@/features/chat/mappers";
import { mapPageRows } from "@/lib/cursor-pages";

const client = new QueryClient();

function HistoryFixture() {
  const { history, pagination } = useConversationChatHistory("example");
  const { listRef, setIsAtBottom, isAtBottom, scrollToBottom } =
    useChatScroll();
  const [tokens, setTokens] = useState(0);
  const [seed, setSeed] = useState<ChatMessage[]>([]);
  if (!history) return null;
  const recent = history.recent.map((message) =>
    mapSavedMessage(message, "example")
  );
  const older = mapPageRows(history.pages, (message) =>
    mapSavedMessage(message, "example")
  );
  if (tokens)
    recent.push({
      id: "live",
      role: "assistant",
      status: "streaming",
      sources: [],
      createdAt: "",
      content: [
        "Streaming " + "token ".repeat(tokens),
        "",
        "| # | **Topic** | Review question |",
        "| --- | --- | --- |",
        ...Array.from(
          { length: 16 },
          (_, i) => `| ${i + 1} | Join ${i + 1} | Which rows match? |`
        ),
      ].join("\n"),
    });
  return (
    <>
      <output hidden id="resident">
        {history.pages.filter((page) => page.items).length}
      </output>
      <button onClick={() => setTokens((n) => n + 300)}>Stream</button>
      <button
        onClick={() =>
          setSeed(
            Array.from(
              { length: 10000 - older.length - history.recent.length },
              (_, i) => ({
                id: String(i + 1),
                role: "user",
                content: "Earlier message " + (i + 1),
                createdAt: "",
                sources: [],
              })
            )
          )
        }
      >
        Seed
      </button>
      {!isAtBottom && <button onClick={scrollToBottom}>Bottom</button>}
      <ConversationTranscript
        listRef={listRef}
        onAtBottomChange={setIsAtBottom}
        pagination={seed.length ? undefined : pagination}
        olderMessages={seed.length ? [...seed, ...older] : older}
        messages={recent}
        runInFlight={tokens > 0}
        conversationId="example"
      />
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <HistoryFixture />
  </QueryClientProvider>
);
