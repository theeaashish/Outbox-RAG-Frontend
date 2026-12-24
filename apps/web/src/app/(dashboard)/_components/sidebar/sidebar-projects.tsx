"use client";

import type { ComponentProps } from "react";
import { useConversationSearch } from "@/features/conversations";
import { projectPath } from "../../_lib/project-path";
import { ProjectNode } from "./project-node";
import { filterProjects, type ProjectItem } from "./sidebar-data";

type SidebarProjectsProps = Omit<
  ComponentProps<typeof ProjectNode>,
  "project" | "selected" | "expanded"
> & {
  projects: ProjectItem[];
  expandedProjectIds: ReadonlySet<string>;
  pathname?: string;
  activeProjectId: string | null;
};

export function SidebarProjects({
  projects,
  expandedProjectIds,
  pathname,
  activeProjectId,
  activeSessionId,
  query,
  collapsed,
  ...actions
}: SidebarProjectsProps) {
  const term = !collapsed && projects.length ? query.trim() : "";
  const search = useConversationSearch(term);
  const visible = filterProjects(projects, term, search.conversations);
  return (
    <>
      {visible.map((project) => (
        <ProjectNode
          key={project.id}
          project={project}
          selected={pathname === projectPath(project.id)}
          expanded={expandedProjectIds.has(project.id)}
          query={term}
          collapsed={collapsed}
          activeSessionId={
            project.id === activeProjectId ? activeSessionId : null
          }
          {...actions}
        />
      ))}
      {!collapsed &&
        (search.pending ? (
          <p role="status" className="px-2 py-1 text-xs text-zinc-500">
            Searching chats…
          </p>
        ) : search.failed ? (
          <div
            role="alert"
            className="flex items-center justify-between px-2 py-1 text-xs text-rose-600"
          >
            Couldn’t search chats
            <button
              type="button"
              className="cursor-pointer underline"
              onClick={search.retry}
            >
              Retry
            </button>
          </div>
        ) : search.hasMore ? (
          <button
            type="button"
            disabled={search.loadingMore}
            onClick={search.loadMore}
            className="h-7 shrink-0 cursor-pointer px-2 text-start text-xs text-zinc-500 hover:underline disabled:cursor-wait dark:text-zinc-400"
          >
            {search.loadingMore ? "Loading…" : "Show more results"}
          </button>
        ) : (
          visible.length === 0 && (
            <p
              role="status"
              className="px-2 py-1 text-xs text-zinc-500 dark:text-zinc-400"
            >
              {projects.length
                ? "No matching projects or chats."
                : "No projects yet."}
            </p>
          )
        ))}
    </>
  );
}
