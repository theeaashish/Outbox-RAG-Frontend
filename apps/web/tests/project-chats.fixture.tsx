import { useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SidebarProjects } from "@/app/(dashboard)/_components/sidebar/sidebar-projects";
import {
  applyConversationTitleToCache,
  conversationKeys,
  useCreateProjectConversation,
  useDeleteConversation,
} from "@/features/conversations";

const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
client.setQueryData(conversationKeys.detail("a12"), {
  id: "a12",
  title: "Old chat",
  knowledge_base_id: "a",
  updated_at: new Date().toISOString(),
});

function Projects() {
  const [expanded, setExpanded] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const create = useCreateProjectConversation();
  const remove = useDeleteConversation();
  return (
    <>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <SidebarProjects
        projects={["a", "b"].map((id) => ({
          id,
          name: "Project " + id,
          knowledgeBaseId: id,
        }))}
        expandedProjectIds={new Set(expanded)}
        activeProjectId="a"
        activeSessionId="a12"
        query={query}
        collapsed={false}
        onToggle={(id) =>
          setExpanded(
            expanded.includes(id)
              ? expanded.filter((x) => x !== id)
              : [...expanded, id]
          )
        }
        onNewChat={(id) => create.mutate(id)}
        onDeleteSession={(id, conversationId) =>
          remove.mutate({ conversationId, knowledgeBaseId: id })
        }
      />
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <Projects />
    <button
      onClick={() =>
        applyConversationTitleToCache(client, {
          conversationId: "a8",
          title: "Updated title",
        })
      }
    >
      Rename
    </button>
  </QueryClientProvider>
);
