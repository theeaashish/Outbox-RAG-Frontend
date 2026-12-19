import { useRef, type ReactNode } from "react";
import {
  RiArticleLine,
  RiBookOpenLine,
  RiFileList3Line,
  RiQuestionAnswerLine,
  RiTableLine,
  RiDoubleQuotesL,
  RiGitMergeLine,
} from "@remixicon/react";
import { Button, cx, LogoIcon } from "@repo/ui";
import { useKnowledgeBaseDocuments } from "@/features/documents";

const STARTER_PROMPTS = [
  {
    label: "Summarize",
    icon: RiArticleLine,
    prompt:
      "Summarize the main ideas in this project. Cite the passages that support each point.",
  },
  {
    label: "Compare sources",
    multiple: true,
    icon: RiGitMergeLine,
    prompt:
      "Where do the sources agree or disagree? Compare their claims and cite each source.",
  },
  {
    label: "Explain key terms",
    icon: RiBookOpenLine,
    prompt:
      "Explain the key terms in these documents in plain language, with an example for each.",
  },
  {
    label: "Find evidence",
    icon: RiDoubleQuotesL,
    prompt:
      "Identify the main claims and quote the strongest evidence for each, with citations.",
  },
  {
    label: "Make a table",
    icon: RiTableLine,
    prompt:
      "Make a table of the most important facts, with a column for the source of each fact.",
  },
  {
    label: "Study guide",
    icon: RiFileList3Line,
    prompt:
      "Organize the main topics into a study guide with a short explanation and a review question for each topic.",
  },
  {
    label: "Quiz me",
    icon: RiQuestionAnswerLine,
    prompt:
      "Quiz me on these documents one question at a time. Wait for my answer before explaining the correct answer with a citation.",
  },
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
  hidePrompts?: boolean;
  onPrompt?: (prompt: string) => void;
}

export function ChatWelcome({
  project,
  emptyHeading = "What would you like to know?",
  emptyDescription = "Ask questions grounded in your project documents.",
  children,
  onPrompt,
  hidePrompts,
}: ChatWelcomeProps) {
  const composer = useRef<HTMLDivElement>(null);
  const { data } = useKnowledgeBaseDocuments(project?.knowledgeBaseId);
  const ready =
    data?.results.filter((doc) => doc.status === "ready").length ?? 0;
  return (
    <div className="scrollbar-thin flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-8 pb-[10dvh] sm:px-8">
      <div className="mx-auto my-auto flex w-full max-w-2xl flex-col items-center">
        {!project && <LogoIcon className="mb-4 size-8" aria-hidden="true" />}
        <h1 className="max-w-full text-center text-xl font-medium tracking-tight text-balance wrap-anywhere text-zinc-900 sm:text-2xl sm:leading-tight dark:text-zinc-50">
          {project ? (
            <>
              What would you ask about{" "}
              <span className="text-accent-600 dark:text-accent-400">
                {project.name}
              </span>
              ?
            </>
          ) : (
            emptyHeading
          )}
        </h1>
        {!project && emptyDescription && (
          <p className="mt-2 text-center text-[13px] text-zinc-600 dark:text-zinc-400">
            {emptyDescription}
          </p>
        )}
        <div className="mt-6 w-full" ref={composer}>
          {children}
        </div>
        {ready > 0 && onPrompt && (
          <div
            className={cx(
              "mt-4 flex max-w-xl flex-wrap items-center justify-center gap-1",
              hidePrompts && "invisible"
            )}
            role="group"
            aria-label="Question starters"
          >
            {STARTER_PROMPTS.filter(
              (starter) => !("multiple" in starter) || ready > 1
            ).map(({ label, prompt, icon: Icon }) => (
              <Button
                type="button"
                variant="ghost"
                size="default"
                key={label}
                title={prompt}
                onClick={() => {
                  onPrompt(prompt);
                  composer.current?.querySelector("textarea")?.focus();
                }}
                className="gap-1.5 px-2.5 text-xs font-normal text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <Icon className="size-3.5 shrink-0" aria-hidden />
                {label}
              </Button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
