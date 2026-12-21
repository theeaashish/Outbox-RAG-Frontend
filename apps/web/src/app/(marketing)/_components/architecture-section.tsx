"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  RiCheckLine,
  RiCloseLine,
  RiFilePdfLine,
  RiLockLine,
  RiShieldCheckLine,
} from "@remixicon/react";
import { cx, useThemeMode } from "@repo/ui";
import { panelSurfaceClassName } from "@/app/(dashboard)/_components/panel";
import { MatchScoreBadge } from "@/app/(dashboard)/_components/sources-drawer";
import {
  Check,
  Connector,
  useReducedMotion,
  States,
  type Act,
  type Rect,
} from "@/components/stageshow-kit";
import { PictureStage, usePictureWidth } from "./picture-stage";
import "./architecture-section.css";

interface StageInfo {
  id: string;
  tab: string;
  step: string;
  headline: string;
  copy: string;
  detailLeft: string;
  detailRight: string;
}

const STAGES: readonly StageInfo[] = [
  {
    id: "upload",
    tab: "1. Upload",
    step: "Stage 01 of 04",
    headline: "Saved in one database transaction.",
    copy: "Your PDF record and its outbox event commit together to PostgreSQL before the upload request returns—nothing can slip between storage and the queue.",
    detailLeft: "PostgreSQL 16",
    detailRight: "Single ACID commit < 25 ms",
  },
  {
    id: "index",
    tab: "2. Index",
    step: "Stage 02 of 04",
    headline: "Fenced workers prevent duplicate chunks.",
    copy: "Each worker locks the row with SELECT … FOR UPDATE and holds a unique UUID v4 lease token so slow or retried workers can never overwrite newer vectors.",
    detailLeft: "UUID v4 lease",
    detailRight: "Split-brain safe · DLQ recovery",
  },
  {
    id: "retrieve",
    tab: "3. Retrieve",
    step: "Stage 03 of 04",
    headline: "Isolated 768d vector search.",
    copy: "Queries match only ready PDFs inside the active project, then wrap retrieved passages inside isolated context boundaries so document text stays data.",
    detailLeft: "pgvector HNSW",
    detailRight: "768d cosine · project scoped",
  },
  {
    id: "cite",
    tab: "4. Cite",
    step: "Stage 04 of 04",
    headline: "Every citation audited before it streams.",
    copy: "Before tokens settle, CitationValidator checks every [N] reference against retrieved sources so every badge opens a verified page and similarity score.",
    detailLeft: "CitationValidator",
    detailRight: "Zero ungrounded references",
  },
] as const;

type DiagramBeat = { step: 0 | 1 | 2 };
const BEAT_START: DiagramBeat = { step: 0 };
const BEAT_END: DiagramBeat = { step: 2 };

async function runStageBeat(a: Act<DiagramBeat>) {
  await a.wait(160);
  await a.set({ step: 1 });
  await a.wait(360);
  await a.set({ step: 2 });
}

function rightEdge(r: Rect) {
  return { x: r.x + r.width, y: r.y + r.height / 2 };
}

function leftEdge(r: Rect) {
  return { x: r.x, y: r.y + r.height / 2 };
}

function bottomEdge(r: Rect) {
  return { x: r.x + r.width / 2, y: r.y + r.height };
}

function topEdge(r: Rect) {
  return { x: r.x + r.width / 2, y: r.y };
}

function ArchitectureScene({
  activeIndex,
  beat,
  isCompact,
  rect,
}: {
  activeIndex: number;
  beat: DiagramBeat;
  isCompact: boolean;
  rect: (name: string) => Rect | null;
}) {
  const connected = beat.step >= 1;
  const settled = beat.step >= 2;

  if (activeIndex === 0) {
    const pdfRect = rect("arch-pdf");
    const docRect = rect("arch-doc-row");
    const outboxRect = rect("arch-outbox-row");

    return (
      <div
        className="arch-scene relative flex h-full w-full items-center justify-center p-5 sm:p-8"
        inert
        aria-hidden="true"
      >
        <div
          className={cx(
            "relative z-10 flex w-full max-w-120 items-center justify-between",
            isCompact ? "flex-col gap-6" : "flex-row gap-8"
          )}
        >
          <div
            data-target="arch-pdf"
            className={cx(
              "arch-card-enter flex shrink-0 items-center gap-2.5 px-3.5 py-3",
              panelSurfaceClassName
            )}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-500 dark:bg-rose-950/50 dark:text-rose-400">
              <RiFilePdfLine className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-zinc-900 dark:text-zinc-100">
                contract-2026.pdf
              </p>
              <p className="text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                2.4 MB · upload
              </p>
            </div>
          </div>

          <div className="flex w-full max-w-58 flex-col gap-2.5">
            <div
              data-target="arch-doc-row"
              className={cx(
                "arch-card-enter flex items-center justify-between gap-2 px-3 py-2.5 transition-shadow duration-200",
                panelSurfaceClassName,
                settled && "ring-1 ring-emerald-500/25"
              )}
            >
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-medium text-zinc-900 dark:text-zinc-100">
                  documents
                </p>
                <p className="text-[10.5px] text-zinc-400 dark:text-zinc-500">
                  <States
                    value={settled ? "done" : "pending"}
                    align="start"
                    states={{
                      pending: "writing row…",
                      done: "status: pending",
                    }}
                  />
                </p>
              </div>
              <Check
                pending={!settled}
                on={settled}
                size={14}
                className="shrink-0"
              />
            </div>

            <div
              data-target="arch-outbox-row"
              className={cx(
                "arch-card-enter flex items-center justify-between gap-2 px-3 py-2.5 transition-shadow duration-200",
                panelSurfaceClassName,
                settled && "ring-1 ring-emerald-500/25"
              )}
            >
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-medium text-zinc-900 dark:text-zinc-100">
                  outbox_events
                </p>
                <p className="text-[10.5px] text-zinc-400 dark:text-zinc-500">
                  <States
                    value={settled ? "done" : "pending"}
                    align="start"
                    states={{
                      pending: "staging event…",
                      done: "ready to publish",
                    }}
                  />
                </p>
              </div>
              <Check
                pending={!settled}
                on={settled}
                size={14}
                className="shrink-0"
              />
            </div>
          </div>
        </div>

        {!isCompact && pdfRect && docRect && (
          <Connector
            from={rightEdge(pdfRect)}
            to={leftEdge(docRect)}
            route="step"
            show={connected}
            className="arch-flow-line"
          />
        )}
        {!isCompact && pdfRect && outboxRect && (
          <Connector
            from={rightEdge(pdfRect)}
            to={leftEdge(outboxRect)}
            route="step"
            show={connected}
            className="arch-flow-line"
          />
        )}
        {isCompact && pdfRect && docRect && (
          <Connector
            from={bottomEdge(pdfRect)}
            to={topEdge(docRect)}
            route="v"
            show={connected}
            className="arch-flow-line"
          />
        )}
      </div>
    );
  }

  if (activeIndex === 1) {
    return (
      <div
        className="arch-scene relative flex h-full w-full items-center justify-center p-5 sm:p-8"
        inert
        aria-hidden="true"
      >
        <div className="relative z-10 flex w-full max-w-101 flex-col gap-3">
          <div
            className={cx(
              "arch-card-enter p-4 transition-all duration-300",
              panelSurfaceClassName,
              settled && "ring-1 ring-accent-500/25"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-zinc-900 dark:text-zinc-100">
                <span className="flex size-6 items-center justify-center rounded-md bg-accent-50 text-accent-600 dark:bg-accent-950/60 dark:text-accent-400">
                  <RiLockLine className="size-3.5" />
                </span>
                <span>Worker A · Active lease</span>
              </span>
              <span
                className={cx(
                  "inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-colors duration-200",
                  settled
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                    : "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300"
                )}
              >
                {settled ? (
                  <RiCheckLine className="size-3" />
                ) : (
                  <span className="size-1.5 animate-pulse rounded-full bg-blue-500" />
                )}
                <States
                  value={settled ? "verified" : "checking"}
                  states={{
                    checking: "Checking lease…",
                    verified: "Token verified",
                  }}
                />
              </span>
            </div>

            <div className="mt-2.5 flex items-center justify-between rounded-lg bg-zinc-50 px-2.5 py-1.5 font-mono text-[10.5px] text-zinc-500 dark:bg-zinc-800/70 dark:text-zinc-400">
              <span>token: 8f4c…e91a</span>
              <span className="text-zinc-700 dark:text-zinc-200">
                <States
                  value={settled ? "done" : "writing"}
                  align="end"
                  states={{
                    writing: "embedding…",
                    done: "142 chunks → ready",
                  }}
                />
              </span>
            </div>
          </div>

          <div
            className={cx(
              "arch-card-enter px-4 py-3 transition-opacity duration-300",
              panelSurfaceClassName,
              settled ? "opacity-55" : "opacity-90"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
                Stale Worker B · Timed-out lease
              </span>
              <span
                className={cx(
                  "inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium transition-colors",
                  settled
                    ? "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300"
                    : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                )}
              >
                <RiCloseLine className="size-3" />
                <States
                  value={settled ? "blocked" : "queued"}
                  states={{
                    queued: "Stale token",
                    blocked: "Write rejected",
                  }}
                />
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeIndex === 2) {
    const queryRect = rect("arch-query");
    const hit1Rect = rect("arch-hit-1");

    return (
      <div
        className="arch-scene relative flex h-full w-full items-center justify-center p-5 sm:p-8"
        inert
        aria-hidden="true"
      >
        <div className="relative z-10 flex w-full max-w-101 flex-col items-center gap-5">
          <div
            data-target="arch-query"
            className={cx(
              "arch-card-enter inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12.5px] font-medium text-zinc-900 dark:text-zinc-100",
              panelSurfaceClassName
            )}
          >
            <span className="size-1.5 rounded-full bg-accent-500" />
            <span>&ldquo;When does the lease expire?&rdquo;</span>
          </div>

          <div
            data-target="arch-hit-1"
            className={cx(
              "arch-card-enter flex w-full flex-col gap-2 p-3.5 transition-shadow duration-300",
              panelSurfaceClassName,
              settled && "ring-1 ring-accent-500/20"
            )}
          >
            <div className="flex items-center justify-between text-[10.5px] font-medium text-zinc-400 dark:text-zinc-500">
              <span className="inline-flex items-center gap-1 font-mono text-accent-600 dark:text-accent-400">
                <RiShieldCheckLine className="size-3.5" />
                <span>&lt;retrieved_context&gt;</span>
              </span>
              <span>768d HNSW</span>
            </div>

            <div
              className={cx(
                "flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-2.5 py-2 text-xs transition-opacity duration-300 dark:bg-zinc-800/70",
                settled ? "opacity-100" : "opacity-55"
              )}
            >
              <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                lease-spec.pdf · p. 4
              </span>
              <MatchScoreBadge score={0.94} />
            </div>

            <div
              className={cx(
                "flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-2.5 py-2 text-xs transition-opacity duration-300 dark:bg-zinc-800/70",
                settled ? "opacity-100" : "opacity-45"
              )}
            >
              <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                worker-guide.pdf · p. 9
              </span>
              <MatchScoreBadge score={0.89} />
            </div>
          </div>
        </div>

        {queryRect && hit1Rect && (
          <Connector
            from={bottomEdge(queryRect)}
            to={topEdge(hit1Rect)}
            route="straight"
            show={connected}
            className="arch-flow-line"
          />
        )}
      </div>
    );
  }

  const citePillRect = rect("arch-cite-badge");
  const sourceCardRect = rect("arch-cite-source");

  return (
    <div
      className="arch-scene relative flex h-full w-full items-center justify-center p-5 sm:p-8"
      inert
      aria-hidden="true"
    >
      <div className="relative z-10 flex w-full max-w-101 flex-col gap-6">
        <div
          className={cx(
            "arch-card-enter p-4 text-[13px] leading-relaxed text-zinc-800 dark:text-zinc-200",
            panelSurfaceClassName
          )}
        >
          <span>Workers verify the lease token</span>
          <span
            data-target="arch-cite-badge"
            className={cx(
              "mx-1 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-md px-1 font-mono text-[10px] font-semibold transition-colors duration-200",
              settled
                ? "bg-accent-600 text-white"
                : "bg-accent-50 text-accent-700 ring-1 ring-accent-200 dark:bg-accent-950/60 dark:text-accent-300"
            )}
          >
            1
          </span>
          <span>before writing chunks to pgvector.</span>
        </div>

        <div
          data-target="arch-cite-source"
          className={cx(
            "arch-card-enter flex items-center justify-between gap-2.5 p-3.5 transition-all duration-300",
            panelSurfaceClassName,
            settled && "ring-2 ring-accent-500/75"
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={cx(
                "shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors",
                settled
                  ? "bg-accent-600 text-white"
                  : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
              )}
            >
              [1]
            </span>
            <span className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
              lease-spec.pdf
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
              p. 4
            </span>
            <MatchScoreBadge score={0.94} />
          </div>
        </div>
      </div>

      {citePillRect && sourceCardRect && (
        <Connector
          from={bottomEdge(citePillRect)}
          to={topEdge(sourceCardRect)}
          route="curve"
          show={connected}
          className="arch-flow-line"
        />
      )}
    </div>
  );
}

export function ArchitectureSection() {
  const theme = useThemeMode();
  const reducedMotion = useReducedMotion();
  const id = useId();
  const panelId = `${id}-panel`;
  const [activeIndex, setActiveIndex] = useState(0);
  const [userInteracted, setUserInteracted] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);
  const [stageHostRef, stageWidth] = usePictureWidth();

  // Sliding segmented thumb measurements (desktop inline-flex bar)
  const tabListRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [thumbStyle, setThumbStyle] = useState<{
    left: number;
    width: number;
  } | null>(null);

  const currentStage = STAGES[activeIndex]!;
  const currentTabId = `${id}-${currentStage.id}`;
  const isCompact = stageWidth < 440;

  useLayoutEffect(() => {
    const updateThumb = () => {
      const list = tabListRef.current;
      const btn = tabRefs.current[activeIndex];
      if (!list || !btn || window.innerWidth < 640) {
        setThumbStyle(null);
        return;
      }
      setThumbStyle({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
      });
    };
    updateThumb();
    window.addEventListener("resize", updateThumb);
    return () => window.removeEventListener("resize", updateThumb);
  }, [activeIndex]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(Boolean(entry?.isIntersecting)),
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reducedMotion || userInteracted || !inView) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % STAGES.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [inView, reducedMotion, userInteracted]);

  const handleSelectStage = (index: number) => {
    setUserInteracted(true);
    setActiveIndex(index);
  };

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    const lastIndex = STAGES.length - 1;
    let nextIndex: number;
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowRight": {
        const isRtl = getComputedStyle(event.currentTarget).direction === "rtl";
        const forward = (event.key === "ArrowRight") !== isRtl;
        nextIndex = (index + (forward ? 1 : lastIndex)) % STAGES.length;
        break;
      }
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = lastIndex;
        break;
      default:
        return;
    }
    event.preventDefault();
    handleSelectStage(nextIndex);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <section
      ref={sectionRef}
      id="about"
      aria-labelledby="about-heading"
      className="bg-white py-16 sm:py-24 dark:bg-zinc-950"
    >
      <div className="mx-auto w-full max-w-265 px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="about-heading"
            className="text-balance font-medium tracking-[-0.03em] leading-[1.12] text-[clamp(1.625rem,1.1rem+1.8vw,2.375rem)] text-[#1d1d1f] dark:text-zinc-50"
          >
            How every file stays traceable.
          </h2>
          <p className="mx-auto mt-3.5 max-w-[50ch] text-pretty text-[15px] leading-[1.58] text-[#6e6e73] sm:text-[16.5px] dark:text-zinc-400">
            Four stages take a PDF from database commit to an answer cited back
            to its exact page.
          </p>
        </div>

        <div className="mt-8 flex justify-center sm:mt-10">
          <div
            ref={tabListRef}
            role="tablist"
            aria-label="Architecture stages"
            onFocus={() => setUserInteracted(true)}
            className="relative inline-grid grid-cols-2 gap-1 rounded-2xl bg-[#f5f5f7] p-1 ring-1 ring-black/6 sm:inline-flex sm:items-center sm:rounded-full dark:bg-[#14161b] dark:ring-white/8"
          >
            {thumbStyle && (
              <span
                aria-hidden="true"
                className="arch-pill-thumb pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.08),0_0_0_1px_rgb(0_0_0/0.04)] dark:bg-zinc-800 dark:shadow-[0_1px_3px_rgb(0_0_0/0.35),0_0_0_1px_rgb(255_255_255/0.08)]"
                style={{
                  transform: `translateX(${thumbStyle.left}px)`,
                  width: thumbStyle.width,
                }}
              />
            )}

            {STAGES.map((stage, index) => {
              const isSelected = index === activeIndex;
              return (
                <button
                  key={stage.id}
                  id={`${id}-${stage.id}`}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={panelId}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => handleSelectStage(index)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  className={cx(
                    "relative z-10 cursor-pointer whitespace-nowrap rounded-xl px-4 py-1.5 text-xs font-medium transition-colors duration-150 sm:rounded-full sm:px-4.5 sm:text-[13px]",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500",
                    isSelected
                      ? "bg-white text-[#1d1d1f] shadow-[0_1px_3px_rgb(0_0_0/0.08),0_0_0_1px_rgb(0_0_0/0.04)] sm:bg-transparent sm:shadow-none dark:bg-zinc-800 dark:text-zinc-50 dark:sm:bg-transparent dark:sm:shadow-none"
                      : "text-[#6e6e73] hover:text-[#1d1d1f] dark:text-zinc-400 dark:hover:text-zinc-100"
                  )}
                >
                  {stage.tab}
                </button>
              );
            })}
          </div>
        </div>

        <div
          id={panelId}
          role="tabpanel"
          aria-labelledby={currentTabId}
          tabIndex={0}
          onFocus={() => setUserInteracted(true)}
          data-theme={theme}
          className="mt-5 overflow-hidden rounded-[22px] bg-[#f5f5f7] ring-1 ring-black/5.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 dark:bg-[#14161b] dark:ring-white/8"
        >
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,390px)_minmax(0,1fr)]">
            <div className="flex flex-col justify-between p-6 sm:p-9">
              <div key={currentStage.id} className="arch-copy-enter">
                <span className="font-mono text-[11px] font-medium text-zinc-400 tabular-nums dark:text-zinc-500">
                  {currentStage.step}
                </span>
                <h3 className="mt-2.5 text-balance text-[22px] font-semibold tracking-tight leading-[1.18] text-[#1d1d1f] sm:text-[25px] dark:text-zinc-50">
                  {currentStage.headline}
                </h3>
                <p className="mt-3 text-pretty text-[14.5px] leading-[1.6] text-[#6e6e73] sm:text-[15px] dark:text-zinc-400">
                  {currentStage.copy}
                </p>
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-between gap-2 border-t border-black/6 pt-4 text-xs dark:border-white/8">
                <span className="font-medium text-[#1d1d1f] dark:text-zinc-200">
                  {currentStage.detailLeft}
                </span>
                <span className="font-mono text-[11px] text-[#6e6e73] dark:text-zinc-400">
                  {currentStage.detailRight}
                </span>
              </div>
            </div>

            <div
              ref={stageHostRef}
              className="arch-diagram-bg relative min-w-0 border-t border-black/5 lg:border-t-0 lg:border-l dark:border-white/[0.07]"
            >
              <PictureStage<DiagramBeat>
                key={activeIndex}
                className="ob-tailwind arch-stage"
                width={stageWidth}
                height={isCompact ? 296 : 336}
                theme={theme}
                initial={BEAT_START}
                poster={BEAT_END}
                play="once"
                script={runStageBeat}
              >
                {(s, rect) => (
                  <ArchitectureScene
                    activeIndex={activeIndex}
                    beat={s}
                    isCompact={isCompact}
                    rect={rect}
                  />
                )}
              </PictureStage>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
