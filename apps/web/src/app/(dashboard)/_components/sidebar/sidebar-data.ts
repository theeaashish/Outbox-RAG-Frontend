import { dashboardConversationPath } from "@/app/(dashboard)/_lib/conversation-path";
import type { Conversation } from "@/features/conversations/types";
import { formatConversationTitle } from "@/features/conversations/title";
import { formatRelativeTime } from "@/utils";

export function toSession(projectId: string, chat: Conversation): ChatSession {
  return {
    id: chat.id,
    title: formatConversationTitle(chat.title),
    time: formatRelativeTime(chat.updated_at),
    href: dashboardConversationPath(projectId, chat.id),
  };
}

export interface ChatSession {
  id: string;
  title: string;
  time: string;
  href?: string;
}

export interface KnowledgeBaseFile {
  id: string;
  name: string;
  sizeBytes: number;
}

export interface ProjectItem {
  id: string;
  name: string;
  description?: string;
  knowledgeBaseId: string;
  knowledgeBase?: KnowledgeBaseFile[];
  expanded?: boolean;
  sessions?: ChatSession[];
}

export function filterProjects(
  projects: ProjectItem[],
  query: string,
  matches: Conversation[]
): ProjectItem[] {
  const term = query.trim().toLowerCase();
  if (!term) return projects;
  const grouped = new Map<string, Conversation[]>();
  for (const chat of matches) {
    const group = grouped.get(chat.knowledge_base_id) ?? [];
    group.push(chat);
    grouped.set(chat.knowledge_base_id, group);
  }
  return projects.flatMap((project) => {
    const chats = grouped.get(project.knowledgeBaseId);
    if (!chats && !project.name.toLowerCase().includes(term)) return [];
    return [
      {
        ...project,
        sessions: chats?.map((chat) => toSession(project.id, chat)),
      },
    ];
  });
}
