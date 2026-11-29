import type { ReactNode } from "react";
import { RiFilePdfLine } from "@remixicon/react";
import { LogoIcon } from "@repo/ui";
import { useKnowledgeBaseDocuments } from "@/features/documents";
import {
  useDashboardProjects,
  type KnowledgeBaseDialogTarget,
} from "./sidebar/sidebar-data-provider";

const STARTER_PROMPTS = [
  "Summarize the key concepts",
  "What are the main takeaways?",
  "List the key topics covered",
] as const;

export interface ChatWelcomeProject {
  id: string;
  name: string;
  knowledgeBaseId?: string;
}

interface ChatWelcomeProps {
  project?: ChatWelcomeProject;
  emptyHeading?: string;
  emptyDescription?: string;
  children: ReactNode;
}

export function ChatWelcome({
  project,
  emptyHeading = "What would you like to know?",
  emptyDescription = "Ask questions grounded in your project documents.",
  children,
}: ChatWelcomeProps) {
  return (
    <div className="scrollbar-thin flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-8 sm:px-8">
      <div className="mx-auto my-auto flex w-full max-w-2xl flex-col items-center">
        <LogoIcon className="mb-4 size-8" aria-hidden="true" />
        <h1 className="max-w-full text-center text-xl font-semibold tracking-tight wrap-anywhere text-zinc-900 sm:text-2xl dark:text-zinc-50">
          {project?.name ? `Ask anything about ${project.name}` : emptyHeading}
        </h1>
        <p className="mt-1.5 text-center text-xs text-zinc-600 dark:text-zinc-400">
          {project?.knowledgeBaseId ? (
            <ProjectSourceSummary
              name={project.name}
              knowledgeBaseId={project.knowledgeBaseId}
              projectId={project.id}
            />
          ) : (
            emptyDescription
          )}
        </p>
        <div className="mt-6 w-full">{children}</div>
      </div>
    </div>
  );
}

function ProjectSourceSummary(target: KnowledgeBaseDialogTarget) {
  const { openKnowledgeBase } = useDashboardProjects();
  const { data, isError } = useKnowledgeBaseDocuments(target.knowledgeBaseId);

  let summary = isError ? "Couldn’t check sources." : "Checking sources…";
  let action = "Manage sources";

  if (data) {
    const { results } = data;
    const readyCount = results.filter(
      ({ status }) => status === "ready"
    ).length;

    if (readyCount > 0) {
      summary = `${readyCount} ${readyCount === 1 ? "PDF" : "PDFs"} indexed and ready for citations.`;
    } else if (results.length > 0) {
      summary = `${results.length} ${results.length === 1 ? "document" : "documents"} in knowledge base.`;
      action = "View status";
    } else {
      summary = "No PDFs indexed yet.";
      action = "Upload PDFs";
    }
  }

  return (
    <>
      <span aria-live="polite" className="tabular-nums">
        {summary}
      </span>{" "}
      <button
        type="button"
        onClick={() => openKnowledgeBase(target)}
        className="cursor-pointer rounded-sm font-medium whitespace-nowrap text-accent-600 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 dark:text-accent-400"
      >
        {action}
      </button>
    </>
  );
}

export function StarterPrompts({
  disabled = false,
  onSelect,
}: {
  disabled?: boolean;
  onSelect: (prompt: string) => void;
}) {
  if (disabled) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
      {STARTER_PROMPTS.map((prompt) => (
        <button
          key={prompt}
          type="button"
          onClick={() => onSelect(prompt)}
          className="cursor-pointer rounded-full border border-zinc-200/90 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-600 shadow-2xs transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100 dark:focus-visible:ring-zinc-700"
        >
          {prompt}
        </button>
      ))}
    </div>
  );
}

export function KnowledgeBaseHeaderButton({
  project,
}: {
  project?: ChatWelcomeProject;
}) {
  const { openKnowledgeBase } = useDashboardProjects();
  const knowledgeBaseId = project?.knowledgeBaseId;
  if (!project || !knowledgeBaseId) return null;

  return (
    <button
      type="button"
      onClick={() =>
        openKnowledgeBase({
          name: project.name,
          knowledgeBaseId,
          projectId: project.id,
        })
      }
      className="flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-zinc-50/60 px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
      title="Manage Knowledge Base"
    >
      <RiFilePdfLine className="size-3.5 text-rose-500" aria-hidden />
      <span>Knowledge Base</span>
    </button>
  );
}
