import { useRef, type ReactNode } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  BookOpen01Icon,
  File01Icon,
  GitMergeIcon,
  HelpCircleIcon,
  Note01Icon,
  QuoteUpIcon,
  Table01Icon,
} from "@hugeicons/core-free-icons";
import { cx, LogoIcon } from "@repo/ui";
import { useKnowledgeBaseDocuments } from "@/features/documents";

interface StarterPrompt {
  label: string;
  icon: IconSvgElement;
  prompt: string;
  multiple?: boolean;
}

const STARTER_PROMPTS: readonly StarterPrompt[] = [
  {
    label: "Summarize",
    icon: Note01Icon,
    prompt:
      "Summarize the main ideas in this project. Cite the passages that support each point.",
  },
  {
    label: "Compare sources",
    multiple: true,
    icon: GitMergeIcon,
    prompt:
      "Where do the sources agree or disagree? Compare their claims and cite each source.",
  },
  {
    label: "Explain key terms",
    icon: BookOpen01Icon,
    prompt:
      "Explain the key terms in these documents in plain language, with an example for each.",
  },
  {
    label: "Find evidence",
    icon: QuoteUpIcon,
    prompt:
      "Identify the main claims and quote the strongest evidence for each, with citations.",
  },
  {
    label: "Make a table",
    icon: Table01Icon,
    prompt:
      "Make a table of the most important facts, with a column for the source of each fact.",
  },
  {
    label: "Study guide",
    icon: File01Icon,
    prompt:
      "Organize the main topics into a study guide with a short explanation and a review question for each topic.",
  },
  {
    label: "Quiz me",
    icon: HelpCircleIcon,
    prompt:
      "Quiz me on these documents one question at a time. Wait for my answer before explaining the correct answer with a citation.",
  },
];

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
    <div className="scrollbar-thin flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-8 pb-[12dvh] sm:px-8">
      <div className="mx-auto my-auto flex w-full max-w-[660px] flex-col items-center">
        {!project && (
          <LogoIcon className="mb-4 size-7 shrink-0" aria-hidden="true" />
        )}
        <h1 className="max-w-full text-center text-[22px] font-medium tracking-[-0.025em] text-balance wrap-anywhere text-neutral-900 sm:text-[26px] sm:leading-[1.2] dark:text-neutral-100">
          {project ? `Ask ${project.name}` : emptyHeading}
        </h1>
        {!project && emptyDescription && (
          <p className="mt-2 text-center text-[13px] text-neutral-500 dark:text-neutral-400">
            {emptyDescription}
          </p>
        )}
        <div className="mt-6 w-full" ref={composer}>
          {children}
        </div>
        {ready > 0 && onPrompt && (
          <div
            className={cx(
              "mt-4 flex max-w-xl flex-wrap items-center justify-center gap-1.5",
              hidePrompts && "invisible"
            )}
            role="group"
            aria-label="Question starters"
          >
            {STARTER_PROMPTS.filter(
              (starter) => !starter.multiple || ready > 1
            ).map(({ label, prompt, icon }) => (
              <button
                type="button"
                key={label}
                title={prompt}
                onClick={() => {
                  onPrompt(prompt);
                  composer.current?.querySelector("textarea")?.focus();
                }}
                className="inline-flex h-7.5 cursor-pointer items-center gap-1.5 rounded-full bg-black/[0.035] px-3 text-[12.5px] font-normal text-neutral-600 transition-colors hover:bg-black/[0.065] hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400/60 dark:bg-white/[0.05] dark:text-neutral-400 dark:hover:bg-white/[0.09] dark:hover:text-neutral-100"
              >
                <HugeiconsIcon
                  icon={icon}
                  size={13}
                  strokeWidth={1.65}
                  className="shrink-0 text-neutral-400 dark:text-neutral-500"
                  aria-hidden
                />
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
