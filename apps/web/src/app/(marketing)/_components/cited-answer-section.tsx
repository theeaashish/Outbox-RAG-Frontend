"use client";

import { useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Pdf01Icon, Shield01Icon } from "@hugeicons/core-free-icons";
import { cx, useThemeMode } from "@repo/ui";
import { MatchScoreBadge } from "@/app/(dashboard)/_components/sources-drawer";
import { Bar, useReducedMotion } from "@/components/stageshow-kit";
import "./cited-answer-section.css";

interface CitedClaim {
  citation: 1 | 2 | 3;
  claimText: string;
  documentName: string;
  pageLabel: string;
  chunkLabel: string;
  score: number;
  clauseHeading: string;
  excerpt: string;
}

const CITED_CLAIMS: readonly CitedClaim[] = [
  {
    citation: 1,
    claimText:
      "Monthly uptime below 99.9% triggers a 10% service credit automatically.",
    documentName: "enterprise-sla-2026.pdf",
    pageLabel: "p. 4",
    chunkLabel: "Chunk 4",
    score: 0.95,
    clauseHeading: "Section 4.2 · Service Level Credits",
    excerpt:
      "If Monthly Uptime Percentage falls below 99.90%, Customer receives an automatic 10% credit applied toward the next billing invoice without filing a support claim.",
  },
  {
    citation: 2,
    claimText:
      "Outages exceeding four consecutive hours raise the credit to 25% of monthly fees.",
    documentName: "billing-schedule.pdf",
    pageLabel: "p. 6",
    chunkLabel: "Chunk 9",
    score: 0.92,
    clauseHeading: "Section 4.4 · Extended Disruption Tier",
    excerpt:
      "Any single continuous service unavailability exceeding four (4) hours entitles Customer to an elevated 25% credit against total recurring fees for that calendar month.",
  },
  {
    citation: 3,
    claimText:
      "Scheduled maintenance announced 48 hours in advance is excluded from downtime.",
    documentName: "maintenance-policy.pdf",
    pageLabel: "p. 11",
    chunkLabel: "Chunk 15",
    score: 0.89,
    clauseHeading: "Exhibit B · Scheduled Windows",
    excerpt:
      "Planned infrastructure maintenance windows published on the status feed at least forty-eight (48) hours prior to execution are excluded from uptime calculations.",
  },
] as const;

export function CitedAnswerSection() {
  const theme = useThemeMode();
  const reducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const userInteractedRef = useRef(false);
  const [activeCitation, setActiveCitation] = useState<1 | 2 | 3>(1);
  const [animateSwap, setAnimateSwap] = useState(false);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || reducedMotion) return;

    let timerId = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        timerId = window.setTimeout(() => {
          if (userInteractedRef.current) return;
          setAnimateSwap(true);
          setActiveCitation(2);
        }, 700);
      },
      { threshold: 0.4 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      window.clearTimeout(timerId);
    };
  }, [reducedMotion]);

  const activeClaim =
    CITED_CLAIMS.find((item) => item.citation === activeCitation) ??
    CITED_CLAIMS[0]!;

  const handleSelectCitation = (citation: 1 | 2 | 3) => {
    userInteractedRef.current = true;
    if (citation === activeCitation) return;
    setAnimateSwap(true);
    setActiveCitation(citation);
  };

  return (
    <section
      id="citations"
      aria-labelledby="cited-answer-heading"
      className="bg-white py-16 sm:py-24 dark:bg-[#0a0a0a]"
    >
      <div className="mx-auto w-full max-w-265 px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="cited-answer-heading"
            className="text-balance font-medium tracking-[-0.03em] leading-[1.12] text-[clamp(1.625rem,1.1rem+1.8vw,2.375rem)] text-neutral-900 dark:text-neutral-50"
          >
            Every claim opens its page.
          </h2>
          <p className="mx-auto mt-3.5 max-w-[52ch] text-pretty text-[15px] leading-[1.58] text-neutral-500 sm:text-[16.5px] dark:text-neutral-400">
            Select any inline citation to jump straight to the matching PDF
            passage, page number, and similarity score.
          </p>
        </div>

        <div
          ref={stageRef}
          data-theme={theme}
          className="ca-stage mt-10 overflow-hidden rounded-[24px] border border-black/[0.06] bg-[#f5f5f4] px-5 pt-7 sm:mt-12 sm:px-9 sm:pt-10 lg:px-11 lg:pt-11 dark:border-white/[0.07] dark:bg-[#141414]"
        >
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-stretch lg:gap-12">
            {/* Left column: Unboxed editorial question & answer */}
            <div className="flex min-w-0 flex-col justify-between pb-2 lg:pb-11">
              <div>
                <p className="text-[13.5px] font-medium text-neutral-500 dark:text-neutral-400">
                  “When does a downtime credit apply under our enterprise SLA?”
                </p>

                <div className="mt-5 space-y-4 text-[17px] leading-[1.58] tracking-[-0.01em] sm:text-[18.5px]">
                  {CITED_CLAIMS.map((item) => {
                    const isActive = item.citation === activeCitation;

                    return (
                      <p key={item.citation} className="text-pretty">
                        <span
                          className={cx(
                            "ca-claim",
                            isActive
                              ? "text-neutral-900 decoration-accent-500/45 dark:text-neutral-50 dark:decoration-accent-400/55"
                              : "text-neutral-500 decoration-transparent dark:text-neutral-400"
                          )}
                        >
                          {item.claimText}
                        </span>{" "}
                        <button
                          type="button"
                          onClick={() => handleSelectCitation(item.citation)}
                          aria-pressed={isActive}
                          aria-label={`Inspect citation ${item.citation}: ${item.documentName}, ${item.pageLabel}`}
                          className={cx(
                            "ca-cite-pill inline-flex h-5.5 min-w-5.5 cursor-pointer items-center justify-center rounded-md px-1.5 align-[0.08em] text-[11px] font-medium leading-none tabular-nums select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500",
                            isActive
                              ? "bg-accent-600 text-white dark:bg-accent-500"
                              : "bg-black/[0.05] text-neutral-700 hover:bg-accent-50 hover:text-accent-700 dark:bg-white/[0.08] dark:text-neutral-300 dark:hover:bg-accent-950/60 dark:hover:text-accent-300"
                          )}
                        >
                          {item.citation}
                        </button>
                      </p>
                    );
                  })}
                </div>
              </div>

              <div className="mt-8 flex items-center gap-2 text-[12.5px] font-medium text-neutral-500 dark:text-neutral-400">
                <HugeiconsIcon
                  icon={Shield01Icon}
                  size={15}
                  strokeWidth={1.75}
                  className="shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <span>
                  All 3 citations audited against retrieved context before
                  saving
                </span>
              </div>
            </div>

            {/* Right column: Physical stacked PDF page cropped off the bottom edge */}
            <div className="relative min-w-0 pt-3 lg:self-end">
              {/* Quiet back sheet giving real physical document stack depth */}
              <div
                aria-hidden="true"
                className="mx-3 -mb-2.5 h-4 rounded-t-xl border border-b-0 border-black/[0.05] bg-white/75 dark:border-white/[0.06] dark:bg-[#1a1a1a]/80"
              />

              {/* Active PDF Page Sheet */}
              <div className="relative rounded-t-2xl border border-b-0 border-black/[0.06] bg-white px-5 pt-5 pb-8 shadow-[0_20px_44px_-16px_rgb(0_0_0/0.1)] sm:px-7 sm:pt-6 sm:pb-10 dark:border-white/[0.08] dark:bg-[#1b1b1b] dark:shadow-none">
                <div
                  key={activeClaim.citation}
                  className={cx(animateSwap && "ca-page-enter")}
                >
                  {/* Document header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.05] pb-3.5 dark:border-white/[0.07]">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-black/[0.04] text-neutral-600 dark:bg-white/[0.07] dark:text-neutral-300">
                        <HugeiconsIcon
                          icon={Pdf01Icon}
                          size={15}
                          strokeWidth={1.7}
                          aria-hidden="true"
                        />
                      </span>
                      <span
                        className="truncate text-[13.5px] font-medium text-neutral-900 dark:text-neutral-100"
                        title={activeClaim.documentName}
                      >
                        {activeClaim.documentName}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 text-[11.5px] tabular-nums text-neutral-500 dark:text-neutral-400">
                      <span className="font-medium text-neutral-700 dark:text-neutral-300">
                        {activeClaim.pageLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{activeClaim.chunkLabel}</span>
                      <MatchScoreBadge score={activeClaim.score} />
                    </div>
                  </div>

                  {/* Surrounding PDF paper placeholder lines */}
                  <div className="mt-5 space-y-2.5" aria-hidden="true">
                    <Bar w="36%" h={9} r={4.5} tone={2} />
                    <Bar w="94%" h={7} r={3.5} tone={1} />
                    <Bar w="82%" h={7} r={3.5} tone={1} />
                  </div>

                  {/* Highlighted grounded excerpt on the page */}
                  <div className="my-5 rounded-xl bg-accent-50/75 px-4 py-3.5 dark:bg-accent-950/35">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-medium tracking-[-0.01em] text-accent-700 dark:text-accent-300">
                        {activeClaim.clauseHeading}
                      </span>
                      <span className="text-[11px] font-medium tabular-nums text-accent-700 dark:text-accent-300">
                        [{activeClaim.citation}]
                      </span>
                    </div>
                    <p className="min-h-[9.6em] text-pretty text-[13.5px] leading-[1.6] text-neutral-900 sm:min-h-[6.4em] dark:text-neutral-100">
                      {activeClaim.excerpt}
                    </p>
                  </div>

                  {/* Lower PDF context running off the cropped bottom edge */}
                  <div className="space-y-2.5 opacity-80" aria-hidden="true">
                    <Bar w="96%" h={7} r={3.5} tone={2} />
                    <Bar w="88%" h={7} r={3.5} tone={1} />
                    <Bar w="62%" h={7} r={3.5} tone={1} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
