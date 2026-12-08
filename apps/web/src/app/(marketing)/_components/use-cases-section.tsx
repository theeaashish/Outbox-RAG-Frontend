"use client";

import { useState, type KeyboardEvent } from "react";
import {
  RiArrowUpLine,
  RiBookOpenLine,
  RiFilePdfLine,
  RiFolderOpenLine,
  RiGraduationCapLine,
  RiScales3Line,
  RiTerminalBoxLine,
  type RemixiconComponentType,
} from "@remixicon/react";
import { cx, useThemeMode } from "@repo/ui";
import { MatchScoreBadge } from "@/app/(dashboard)/_components/sources-drawer";
import "./use-cases-section.css";

interface UseCaseFile {
  name: string;
  pages: number;
}

interface UseCaseSource {
  citation: number;
  document: string;
  page: string;
  score: number;
}

interface UseCaseItem {
  id: string;
  title: string;
  summary: string;
  projectName: string;
  fileCount: number;
  files: readonly UseCaseFile[];
  question: string;
  answerBefore: string;
  answerCite1: number;
  answerMiddle: string;
  answerCite2: number;
  answerAfter: string;
  sources: readonly UseCaseSource[];
  icon: RemixiconComponentType;
}

const USE_CASES: readonly UseCaseItem[] = [
  {
    id: "engineering",
    title: "Engineering runbooks",
    summary:
      "Pull exact failover steps from postmortems, architecture specs, and on-call playbooks.",
    projectName: "Platform SRE",
    fileCount: 12,
    files: [
      { name: "failover-runbook.pdf", pages: 14 },
      { name: "rds-topology.pdf", pages: 18 },
      { name: "slo-policy.pdf", pages: 9 },
    ],
    question: "How is a primary database failover triggered during outage?",
    answerBefore:
      "Promote the warm read replica in us-east-2 once health checks miss three intervals ",
    answerCite1: 1,
    answerMiddle: ", then drain active Celery ingestion leases cleanly ",
    answerCite2: 2,
    answerAfter: ".",
    sources: [
      {
        citation: 1,
        document: "failover-runbook.pdf",
        page: "p. 6",
        score: 0.96,
      },
      { citation: 2, document: "rds-topology.pdf", page: "p. 11", score: 0.91 },
    ],
    icon: RiTerminalBoxLine,
  },
  {
    id: "legal",
    title: "Contracts & compliance",
    summary:
      "Verify SLA credits, vendor DPAs, and SOC 2 evidence back to their exact clause.",
    projectName: "Security & Legal",
    fileCount: 8,
    files: [
      { name: "enterprise-sla.pdf", pages: 12 },
      { name: "vendor-dpa.pdf", pages: 16 },
      { name: "soc2-controls.pdf", pages: 22 },
    ],
    question: "Which sub-processors require advance written notice?",
    answerBefore:
      "Customer receives 30 days written notice before onboarding infrastructure sub-processors ",
    answerCite1: 1,
    answerMiddle: ", with objection rights tracked in the annual audit log ",
    answerCite2: 2,
    answerAfter: ".",
    sources: [
      { citation: 1, document: "vendor-dpa.pdf", page: "p. 9", score: 0.94 },
      {
        citation: 2,
        document: "soc2-controls.pdf",
        page: "p. 14",
        score: 0.89,
      },
    ],
    icon: RiScales3Line,
  },
  {
    id: "research",
    title: "Research & whitepapers",
    summary:
      "Compare benchmarks and keep read-only source snapshots intact across long threads.",
    projectName: "Vector Retrieval",
    fileCount: 14,
    files: [
      { name: "hnsw-index.pdf", pages: 19 },
      { name: "fencing-leases.pdf", pages: 11 },
      { name: "outbox-pattern.pdf", pages: 15 },
    ],
    question: "Why use Kleppmann fencing tokens on background workers?",
    answerBefore:
      "Each worker acquires a monotonically checked UUID lease before writing chunks ",
    answerCite1: 1,
    answerMiddle: ", rejecting stale retries after a GC pause or timeout ",
    answerCite2: 2,
    answerAfter: ".",
    sources: [
      {
        citation: 1,
        document: "fencing-leases.pdf",
        page: "p. 4",
        score: 0.95,
      },
      { citation: 2, document: "outbox-pattern.pdf", page: "p. 8", score: 0.9 },
    ],
    icon: RiBookOpenLine,
  },
  {
    id: "study",
    title: "Technical study",
    summary:
      "Group textbooks, SQL guides, and lecture PDFs into clean, searchable notebooks.",
    projectName: "Learn SQL",
    fileCount: 5,
    files: [
      { name: "learn-sql-ch4.pdf", pages: 24 },
      { name: "btree-indexes.pdf", pages: 21 },
      { name: "query-plans.pdf", pages: 13 },
    ],
    question: "When does Postgres skip a composite B-tree index?",
    answerBefore:
      "Queries filtering only on trailing columns bypass the leading index key ",
    answerCite1: 1,
    answerMiddle: ", falling back to a sequential scan above ~15% selectivity ",
    answerCite2: 2,
    answerAfter: ".",
    sources: [
      {
        citation: 1,
        document: "btree-indexes.pdf",
        page: "p. 18",
        score: 0.93,
      },
      { citation: 2, document: "query-plans.pdf", page: "p. 7", score: 0.88 },
    ],
    icon: RiGraduationCapLine,
  },
] as const;

export function UseCasesSection() {
  const theme = useThemeMode();
  const [activeIndex, setActiveIndex] = useState(0);
  const [hasInteracted, setHasInteracted] = useState(false);

  const activeCase = USE_CASES[activeIndex] ?? USE_CASES[0]!;

  const selectIndex = (index: number) => {
    if (index === activeIndex) return;
    setHasInteracted(true);
    setActiveIndex(index);
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      nextIndex = (index + 1) % USE_CASES.length;
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      nextIndex = (index - 1 + USE_CASES.length) % USE_CASES.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = USE_CASES.length - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    selectIndex(nextIndex);
    const list = event.currentTarget.parentElement;
    const buttons = list?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    buttons?.[nextIndex]?.focus();
  };

  return (
    <section
      id="use-cases"
      aria-labelledby="use-cases-heading"
      className="bg-white py-16 sm:py-24 dark:bg-zinc-950"
    >
      <div className="mx-auto w-full max-w-265 px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:items-stretch lg:gap-12">
          {/* Left column: Left-aligned editorial heading + quiet project selector */}
          <div className="flex min-w-0 flex-col justify-between">
            <div>
              <h2
                id="use-cases-heading"
                className="text-balance font-medium tracking-[-0.03em] leading-[1.12] text-[clamp(1.625rem,1.1rem+1.8vw,2.25rem)] text-[#1d1d1f] dark:text-zinc-50"
              >
                One clean project for every library you read.
              </h2>
              <p className="mt-3.5 max-w-[44ch] text-pretty text-[15px] leading-[1.58] text-[#6e6e73] sm:text-[16px] dark:text-zinc-400">
                Keep unrelated PDFs in separate workspaces so search results and
                citations never bleed across teams or topics.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Outbox use cases"
              aria-orientation="vertical"
              className="mt-7 flex flex-col gap-1.5"
            >
              {USE_CASES.map((item, idx) => {
                const isActive = idx === activeIndex;
                const Icon = item.icon;

                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    id={`uc-tab-${item.id}`}
                    aria-selected={isActive}
                    aria-controls={`uc-panel-${item.id}`}
                    onClick={() => selectIndex(idx)}
                    onKeyDown={(e) => handleKeyDown(e, idx)}
                    className={cx(
                      "uc-tab group flex w-full cursor-pointer items-start gap-3.5 rounded-2xl border border-transparent px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500",
                      isActive
                        ? "bg-[#f5f5f7] ring-1 ring-black/5.5 dark:bg-[#14161b] dark:ring-white/8"
                        : "hover:bg-zinc-50 dark:hover:bg-zinc-900/50"
                    )}
                  >
                    <span
                      className={cx(
                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-150",
                        isActive
                          ? "bg-white text-accent-600 shadow-xs ring-1 ring-black/6 dark:bg-zinc-900 dark:text-accent-400 dark:ring-white/10"
                          : "bg-zinc-100 text-zinc-500 group-hover:text-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:group-hover:text-zinc-200"
                      )}
                    >
                      <Icon className="size-4" aria-hidden={true} />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span
                          className={cx(
                            "text-[14.5px] font-medium tracking-[-0.01em]",
                            isActive
                              ? "text-[#1d1d1f] dark:text-zinc-50"
                              : "text-zinc-700 group-hover:text-zinc-950 dark:text-zinc-300 dark:group-hover:text-zinc-100"
                          )}
                        >
                          {item.title}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                          {item.fileCount} PDFs
                        </span>
                      </span>
                      <span className="mt-0.5 block text-pretty text-[13px] leading-[1.48] text-[#6e6e73] dark:text-zinc-400">
                        {item.summary}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right column: Full-height studio matching left column height cleanly */}
          <div
            data-theme={theme}
            className="uc-stage relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-transparent bg-[#f5f5f7] px-5 pt-6 ring-1 ring-black/5.5 sm:px-7 sm:pt-7 dark:bg-[#14161b] dark:ring-white/8"
          >
            <div
              key={activeCase.id}
              role="tabpanel"
              id={`uc-panel-${activeCase.id}`}
              aria-labelledby={`uc-tab-${activeCase.id}`}
              className={cx(
                "flex min-w-0 flex-1 flex-col",
                hasInteracted && "uc-preview-enter"
              )}
            >
              {/* Active Project Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-[13.5px] font-semibold tracking-[-0.01em] text-[#1d1d1f] dark:text-zinc-100">
                  <RiFolderOpenLine
                    className="size-4 text-accent-600 dark:text-accent-400"
                    aria-hidden="true"
                  />
                  <span>{activeCase.projectName}</span>
                </div>
                <span className="text-[11.5px] font-medium tabular-nums text-[#6e6e73] dark:text-zinc-400">
                  Isolated index · {activeCase.fileCount} files
                </span>
              </div>

              {/* Indexed PDF Shelf */}
              <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-2.5">
                {activeCase.files.map((file) => (
                  <div
                    key={file.name}
                    className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-transparent bg-white/90 px-3 py-2 ring-1 ring-black/5 sm:flex-col sm:items-start sm:gap-1 sm:py-2.5 dark:bg-zinc-900/90 dark:ring-white/8"
                  >
                    <div className="flex min-w-0 items-center gap-1.5 sm:w-full">
                      <RiFilePdfLine
                        className="size-3.5 shrink-0 text-rose-500"
                        aria-hidden="true"
                      />
                      <span
                        className="truncate text-[11.5px] font-medium text-zinc-800 dark:text-zinc-200"
                        title={file.name}
                      >
                        {file.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5 text-[10.5px] tabular-nums text-zinc-500 dark:text-zinc-400">
                      <span
                        className="size-1.5 rounded-full bg-emerald-500"
                        aria-hidden="true"
                      />
                      <span>{file.pages} pp.</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Elevated Project Conversation Sheet stretching to bottom crop */}
              <div className="mt-5 flex flex-1 flex-col justify-between rounded-t-2xl border border-transparent border-b-0 bg-white px-5 pt-5 pb-6 shadow-[0_20px_44px_-14px_rgb(0_0_0/0.11),0_3px_10px_rgb(0_0_0/0.04)] ring-1 ring-black/6 sm:px-6 sm:pt-6 sm:pb-7 dark:bg-zinc-900 dark:ring-white/9">
                <div>
                  {/* Prompt pill */}
                  <div className="flex justify-end">
                    <p className="min-h-[2.8em] max-w-[88%] rounded-2xl rounded-br-md bg-[#f5f5f7] px-3.5 py-2 text-pretty text-[13px] leading-[1.45] font-medium text-[#1d1d1f] dark:bg-zinc-800 dark:text-zinc-100">
                      {activeCase.question}
                    </p>
                  </div>

                  {/* Grounded reply */}
                  <p className="mt-4 min-h-[4.8em] text-pretty text-[14.5px] leading-[1.6] text-zinc-800 dark:text-zinc-200">
                    {activeCase.answerBefore}
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-accent-50 px-1 font-mono text-[10px] font-semibold text-accent-700 ring-1 ring-accent-200/80 dark:bg-accent-950/60 dark:text-accent-300 dark:ring-accent-800/60">
                      {activeCase.answerCite1}
                    </span>
                    {activeCase.answerMiddle}
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-accent-50 px-1 font-mono text-[10px] font-semibold text-accent-700 ring-1 ring-accent-200/80 dark:bg-accent-950/60 dark:text-accent-300 dark:ring-accent-800/60">
                      {activeCase.answerCite2}
                    </span>
                    {activeCase.answerAfter}
                  </p>

                  {/* Compact cited sources snapshot list */}
                  <ul className="mt-5 divide-y divide-zinc-100 border-t border-zinc-100 pt-2 dark:divide-zinc-800/70 dark:border-zinc-800">
                    {activeCase.sources.map((src) => (
                      <li
                        key={src.citation}
                        className="flex items-center gap-2 py-2.5 text-[12px] first:pt-2 last:pb-0"
                      >
                        <span className="shrink-0 rounded bg-accent-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-accent-700 ring-1 ring-accent-200/80 dark:bg-accent-950/60 dark:text-accent-300 dark:ring-accent-800/60">
                          [{src.citation}]
                        </span>
                        <span className="min-w-0 flex-1 truncate font-medium text-zinc-800 dark:text-zinc-200">
                          {src.document}
                        </span>
                        <span className="shrink-0 text-[11px] font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
                          {src.page}
                        </span>
                        <MatchScoreBadge score={src.score} />
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Quiet Outbox follow-up composer bar */}
                <div
                  aria-hidden="true"
                  className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-zinc-200/80 bg-[#fafafa] px-3.5 py-2 dark:border-zinc-800 dark:bg-zinc-950/80"
                >
                  <span className="truncate text-[12.5px] text-zinc-500 dark:text-zinc-400">
                    Ask {activeCase.projectName}…
                  </span>
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-zinc-200/80 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                    <RiArrowUpLine className="size-3.5" aria-hidden="true" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
