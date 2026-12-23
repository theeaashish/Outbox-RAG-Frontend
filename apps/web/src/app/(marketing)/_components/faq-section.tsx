"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  ArrowRight02Icon,
  ArrowUpRight01Icon,
  BookOpen01Icon,
  CommandLineIcon,
  GithubIcon,
} from "@hugeicons/core-free-icons";
import { cx } from "@repo/ui";
import "./faq-section.css";

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "crash-recovery",
    question: "What happens if a worker or broker crashes mid-upload?",
    answer:
      "Uploads never wait on AI calls or drop silently between services. Outbox stores your PDF record and an outbox event in one PostgreSQL transaction in under 25 ms. Background workers claim jobs safely and verify a unique UUID v4 fencing token before writing vectors—preventing duplicate chunks and isolating bad payloads in a dead-letter queue.",
  },
  {
    id: "citation-audit",
    question: "How does Outbox prevent fake or hallucinated citations?",
    answer:
      "Every inline [N] reference is checked against the exact chunks retrieved for that conversation turn before the reply is persisted. Ungrounded citations are rejected at audit time, and casual greetings bypass vector retrieval completely so irrelevant files are never attached.",
  },
  {
    id: "deleted-docs",
    question: "What happens to old answers if I delete or replace a PDF?",
    answer:
      "Removing a document clears its vector chunks from search immediately, while past messages retain read-only citation snapshots. Document names and page spans stay intact so historical threads remain readable.",
  },
  {
    id: "isolation",
    question: "Are projects and uploaded documents isolated from each other?",
    answer:
      "Yes. Each project owns a dedicated knowledge base and scoped conversation history. Queries retrieve only ready documents inside the active project, keeping teams, clients, and topics separate.",
  },
  {
    id: "prompt-injection",
    question: "Can instructions inside a PDF hijack the model’s behavior?",
    answer:
      "Retrieved document excerpts are enclosed inside dedicated context boundaries with character-budgeted assembly. Uploaded text is treated strictly as reference material rather than system instructions.",
  },
  {
    id: "self-host",
    question: "Can I self-host Outbox with my own infrastructure?",
    answer:
      "Yes. Both the Next.js workspace and the FastAPI, PostgreSQL (pgvector), Celery, Redis, and S3-compatible backend are MIT-licensed and ready to run locally or in Docker.",
  },
] as const;

export function FaqSection() {
  const [openId, setOpenId] = useState<string | null>(null);

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="faq-section bg-white py-16 sm:py-24 dark:bg-[#0a0a0a]"
    >
      <div className="mx-auto w-full max-w-265 px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,0.74fr)_minmax(0,1.26fr)] lg:items-start lg:gap-16">
          <div className="min-w-0">
            <h2
              id="faq-heading"
              className="text-balance font-medium tracking-[-0.03em] leading-[1.12] text-[clamp(1.625rem,1.1rem+1.8vw,2.25rem)] text-neutral-900 dark:text-neutral-50"
            >
              Common questions.
            </h2>
            <p className="mt-3.5 max-w-[38ch] text-pretty text-[15px] leading-[1.58] text-neutral-500 sm:text-[16px] dark:text-neutral-400">
              How Outbox handles indexing failures, citation checks, project
              isolation, and self-hosting.
            </p>

            {/* Support & source card balancing the left rail without layout shift */}
            <div className="mt-8 rounded-2xl border border-black/[0.06] bg-[#f5f5f4] p-5 dark:border-white/[0.07] dark:bg-[#141414]">
              <p className="text-[14px] font-medium tracking-[-0.01em] text-neutral-900 dark:text-neutral-100">
                Inspect the system directly
              </p>
              <p className="mt-1.5 text-pretty text-[13px] leading-[1.55] text-neutral-500 dark:text-neutral-400">
                Both repositories are MIT-licensed. Read the architecture notes,
                run the Docker stack locally, or open a workspace.
              </p>

              <ul className="mt-4 divide-y divide-black/[0.06] border-t border-black/[0.06] dark:divide-white/[0.07] dark:border-white/[0.07]">
                <li>
                  <a
                    href="https://github.com/theeaashish/Outbox-RAG"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between gap-3 rounded-lg py-2.5 text-[13px] font-medium text-neutral-900 transition-colors hover:text-accent-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 dark:text-neutral-200 dark:hover:text-accent-400"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2.5">
                      <HugeiconsIcon
                        icon={GithubIcon}
                        size={15}
                        strokeWidth={1.75}
                        className="shrink-0 text-neutral-500 transition-colors group-hover:text-accent-600 dark:text-neutral-400 dark:group-hover:text-accent-400"
                        aria-hidden="true"
                      />
                      <span className="truncate">Backend architecture</span>
                    </span>
                    <HugeiconsIcon
                      icon={ArrowUpRight01Icon}
                      size={14}
                      strokeWidth={1.8}
                      className="shrink-0 text-neutral-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent-600 dark:text-neutral-500 dark:group-hover:text-accent-400"
                      aria-hidden="true"
                    />
                  </a>
                </li>

                <li>
                  <a
                    href="https://github.com/theeaashish/Outbox-RAG#8-local-development-setup"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between gap-3 rounded-lg py-2.5 text-[13px] font-medium text-neutral-900 transition-colors hover:text-accent-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 dark:text-neutral-200 dark:hover:text-accent-400"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2.5">
                      <HugeiconsIcon
                        icon={CommandLineIcon}
                        size={15}
                        strokeWidth={1.75}
                        className="shrink-0 text-neutral-500 transition-colors group-hover:text-accent-600 dark:text-neutral-400 dark:group-hover:text-accent-400"
                        aria-hidden="true"
                      />
                      <span className="truncate">Local Docker setup</span>
                    </span>
                    <HugeiconsIcon
                      icon={ArrowUpRight01Icon}
                      size={14}
                      strokeWidth={1.8}
                      className="shrink-0 text-neutral-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent-600 dark:text-neutral-500 dark:group-hover:text-accent-400"
                      aria-hidden="true"
                    />
                  </a>
                </li>

                <li>
                  <Link
                    href="/register"
                    className="group flex items-center justify-between gap-3 rounded-lg pt-2.5 text-[13px] font-medium text-neutral-900 transition-colors hover:text-accent-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 dark:text-neutral-200 dark:hover:text-accent-400"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2.5">
                      <HugeiconsIcon
                        icon={BookOpen01Icon}
                        size={15}
                        strokeWidth={1.75}
                        className="shrink-0 text-neutral-500 transition-colors group-hover:text-accent-600 dark:text-neutral-400 dark:group-hover:text-accent-400"
                        aria-hidden="true"
                      />
                      <span className="truncate">Create a workspace</span>
                    </span>
                    <HugeiconsIcon
                      icon={ArrowRight02Icon}
                      size={14}
                      strokeWidth={1.8}
                      className="shrink-0 text-neutral-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-accent-600 dark:text-neutral-500 dark:group-hover:text-accent-400"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="min-w-0 divide-y divide-black/[0.07] border-y border-black/[0.07] dark:divide-white/[0.08] dark:border-white/[0.08]">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openId === item.id;
              const triggerId = `faq-trigger-${item.id}`;
              const panelId = `faq-panel-${item.id}`;

              return (
                <div key={item.id} className="min-w-0">
                  <button
                    id={triggerId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleItem(item.id)}
                    className="faq-trigger group flex w-full cursor-pointer items-center justify-between gap-5 py-5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-500"
                  >
                    <span
                      className={cx(
                        "text-[15.5px] font-medium tracking-[-0.01em] sm:text-[16px]",
                        isOpen
                          ? "text-neutral-900 dark:text-neutral-50"
                          : "text-neutral-800 group-hover:text-neutral-950 dark:text-neutral-200 dark:group-hover:text-neutral-50"
                      )}
                    >
                      {item.question}
                    </span>

                    <HugeiconsIcon
                      icon={ArrowDown01Icon}
                      size={18}
                      strokeWidth={1.8}
                      className={cx(
                        "faq-chevron shrink-0",
                        isOpen
                          ? "rotate-180 text-neutral-900 dark:text-neutral-100"
                          : "text-neutral-400 group-hover:text-neutral-700 dark:text-neutral-500 dark:group-hover:text-neutral-300"
                      )}
                      aria-hidden="true"
                    />
                  </button>

                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={triggerId}
                    data-open={isOpen}
                    aria-hidden={!isOpen}
                    inert={!isOpen || undefined}
                    className="faq-panel"
                  >
                    <div className="overflow-hidden">
                      <p className="max-w-[65ch] pb-5 pr-8 text-pretty text-[14.5px] leading-[1.65] text-neutral-500 sm:text-[15px] dark:text-neutral-400">
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
