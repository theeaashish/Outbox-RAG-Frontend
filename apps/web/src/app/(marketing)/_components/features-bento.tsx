"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CloudUploadIcon,
  Folder01Icon,
  Folder02Icon,
  Pdf01Icon,
  RefreshIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { BoardButton, cx, useThemeMode } from "@repo/ui";
import { panelSurfaceClassName } from "@/app/(dashboard)/_components/panel";
import { StatusChip } from "./status-chip";
import {
  Bar,
  Check,
  Connector,
  Count,
  useReducedMotion,
  States,
  type Act,
  type Layout,
  type Rect,
} from "@/components/stageshow-kit";
import { PictureStage, usePictureWidth } from "./picture-stage";
import "./features-bento.css";

const STEP = 115;
const LEAD = 380;

type Beat = { on: boolean };
const BEFORE: Beat = { on: false };
const AFTER: Beat = { on: true };

const beat = (index: number) => async (a: Act<Beat>) => {
  await a.wait(LEAD + index * STEP);
  await a.set({ on: true });
};

const ingestionBeat = beat(0);
const commitBeat = beat(1);
const retryBeat = beat(2);
const projectsBeat = beat(3);
const pipelineBeat = beat(4);

function useInViewOnce<T extends Element>(delayMs: number) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let timer = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        timer = window.setTimeout(() => setSeen(true), delayMs);
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, [delayMs]);

  return [ref, seen] as const;
}

function Tile({
  area,
  lead,
  body,
  picture,
  dark = false,
  children,
}: {
  area: "hero" | "stat" | "retry" | "projects" | "pipeline";
  lead?: string;
  body?: string;
  picture?: ReactNode;
  dark?: boolean;
  children?: ReactNode;
}) {
  return (
    <article
      className={cx("fb-tile", `fb-tile--${area}`)}
      data-dark={dark || undefined}
    >
      {lead && (
        <p className="fb-copy">
          <strong>{lead}</strong> {body}
        </p>
      )}
      {children}
      {picture}
    </article>
  );
}

function IngestionPanel({ on, layout }: { on: boolean; layout: Layout }) {
  const isCompact = layout === "compact";

  return (
    <div
      className={cx(
        "fb-hero-panel",
        panelSurfaceClassName,
        isCompact && "fb-hero-panel--compact"
      )}
      inert
      aria-hidden="true"
    >
      <div
        className={cx(
          "flex items-center justify-between gap-3 border-b border-black/[0.06] py-3 pl-4 dark:border-white/[0.07]",
          isCompact ? "pr-8" : "pr-12"
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <HugeiconsIcon
            icon={Folder02Icon}
            size={15}
            strokeWidth={1.7}
            className="shrink-0 text-neutral-500 dark:text-neutral-400"
          />
          <span className="truncate text-[13px] font-medium text-neutral-900 dark:text-neutral-100">
            Platform Docs
          </span>
          <span className="rounded-md bg-black/[0.045] px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums text-neutral-500 dark:bg-white/[0.07] dark:text-neutral-400">
            4 files
          </span>
        </div>

        <span className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg bg-black/[0.04] px-2.5 text-[11px] font-medium text-neutral-700 dark:bg-white/[0.07] dark:text-neutral-200">
          <HugeiconsIcon
            icon={CloudUploadIcon}
            size={13}
            strokeWidth={1.75}
            className="text-neutral-500 dark:text-neutral-400"
          />
          <span>{isCompact ? "Upload" : "Upload PDF"}</span>
        </span>
      </div>

      <div className="divide-y divide-black/[0.05] text-xs dark:divide-white/[0.06]">
        <div
          className={cx(
            "grid items-center gap-3 py-2 pl-4 text-[10.5px] font-medium text-neutral-400 dark:text-neutral-500",
            isCompact
              ? "grid-cols-[minmax(0,1fr)_96px] pr-8"
              : "grid-cols-[minmax(0,1fr)_96px_56px_44px] pr-12"
          )}
        >
          <span>Document</span>
          <span>Status</span>
          {!isCompact && <span className="text-right">Chunks</span>}
          {!isCompact && <span />}
        </div>

        <div
          className={cx(
            "grid items-center gap-3 py-2.5 pl-4",
            isCompact
              ? "grid-cols-[minmax(0,1fr)_96px] pr-8"
              : "grid-cols-[minmax(0,1fr)_96px_56px_44px] pr-12"
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            <HugeiconsIcon
              icon={Pdf01Icon}
              size={15}
              strokeWidth={1.7}
              className="shrink-0 text-neutral-400 dark:text-neutral-500"
            />
            <span className="truncate font-medium text-neutral-800 dark:text-neutral-200">
              q4-financials.pdf
            </span>
          </div>
          <div>
            <StatusChip status="ready" />
          </div>
          {!isCompact && (
            <span className="text-right text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400">
              142
            </span>
          )}
          {!isCompact && (
            <div className="flex justify-end opacity-55">
              <Bar w={40} h={7} r={3.5} tone={2} />
            </div>
          )}
        </div>

        <div
          className={cx(
            "grid items-center gap-3 bg-accent-50/45 py-2.5 pl-4 dark:bg-accent-950/20",
            isCompact
              ? "grid-cols-[minmax(0,1fr)_96px] pr-8"
              : "grid-cols-[minmax(0,1fr)_96px_56px_44px] pr-12"
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            <HugeiconsIcon
              icon={Pdf01Icon}
              size={15}
              strokeWidth={1.7}
              className="shrink-0 text-neutral-500 dark:text-neutral-400"
            />
            <span className="truncate font-medium text-neutral-900 dark:text-neutral-100">
              security-policy.pdf
            </span>
          </div>
          <div>
            <States
              value={on ? "ready" : "processing"}
              align="start"
              states={{
                processing: <StatusChip status="processing" />,
                ready: <StatusChip status="ready" />,
              }}
            />
          </div>
          {!isCompact && (
            <span className="text-right text-[11px] tabular-nums text-neutral-700 dark:text-neutral-300">
              <States
                value={on ? "done" : "wait"}
                align="end"
                states={{
                  wait: "—",
                  done: "86",
                }}
              />
            </span>
          )}
          {!isCompact && (
            <div className="flex justify-end opacity-55">
              <Bar w={44} h={7} r={3.5} tone={2} />
            </div>
          )}
        </div>

        <div
          className={cx(
            "grid items-center gap-3 py-2.5 pl-4",
            isCompact
              ? "grid-cols-[minmax(0,1fr)_96px] pr-8"
              : "grid-cols-[minmax(0,1fr)_96px_56px_44px] pr-12"
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            <HugeiconsIcon
              icon={Pdf01Icon}
              size={15}
              strokeWidth={1.7}
              className="shrink-0 text-neutral-400 dark:text-neutral-500"
            />
            <span className="truncate font-medium text-neutral-800 dark:text-neutral-200">
              runbook-v3.pdf
            </span>
          </div>
          <div>
            <StatusChip status="ready" />
          </div>
          {!isCompact && (
            <span className="text-right text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400">
              64
            </span>
          )}
          {!isCompact && (
            <div className="flex justify-end opacity-55">
              <Bar w={36} h={7} r={3.5} tone={2} />
            </div>
          )}
        </div>

        {/* Deliberately cropped filler row bleeding past bottom edge */}
        <div
          className={cx(
            "grid items-center gap-3 py-2.5 pl-4 opacity-60",
            isCompact
              ? "grid-cols-[minmax(0,1fr)_96px] pr-8"
              : "grid-cols-[minmax(0,1fr)_96px_56px_44px] pr-12"
          )}
        >
          <div className="flex items-center gap-2">
            <Bar w={16} h={16} r={4} tone={2} />
            <Bar w={128} h={8} r={4} tone={2} />
          </div>
          <div>
            <Bar w={54} h={18} r={999} tone={1} />
          </div>
          {!isCompact && (
            <div className="flex justify-end">
              <Bar w={24} h={8} r={4} tone={2} />
            </div>
          )}
          {!isCompact && (
            <div className="flex justify-end">
              <Bar w={32} h={7} r={3.5} tone={2} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function IngestionTile({ theme }: { theme: "light" | "dark" }) {
  const [picture, width] = usePictureWidth();
  const layout: Layout = width < 520 ? "compact" : "wide";

  return (
    <Tile
      area="hero"
      lead="Zero-drop uploads."
      body="Every PDF commits atomically to PostgreSQL and an outbox queue before background workers index a single chunk."
      picture={
        <div ref={picture} className="fb-picture fb-picture--edge">
          <PictureStage<Beat>
            className="ob-tailwind fb-stage"
            width={width}
            height={layout === "compact" ? 236 : 244}
            theme={theme}
            initial={BEFORE}
            poster={AFTER}
            play="once"
            script={ingestionBeat}
          >
            {(s) => <IngestionPanel on={s.on} layout={layout} />}
          </PictureStage>
        </div>
      }
    />
  );
}

function CommitStatTile() {
  const reduced = useReducedMotion();
  const [statRef, seen] = useInViewOnce<HTMLDivElement>(LEAD + STEP);
  const [picture, width] = usePictureWidth();

  return (
    <Tile area="stat" dark>
      <div className="fb-stat">
        <div ref={statRef} className="fb-stat-head">
          <span className="fb-stat-lead">Single ACID commit</span>
          <span className="fb-stat-number">
            <Count
              value={seen || reduced ? 25 : 78}
              format={(n) => `${Math.round(n)} ms`}
              duration={1050}
            />
          </span>
          <p className="fb-stat-label">
            Writes document and outbox rows together before indexing starts.
          </p>
        </div>

        <div ref={picture} className="fb-picture fb-picture--edge">
          <PictureStage<Beat>
            className="ob-tailwind fb-stage"
            width={width}
            height={140}
            theme="dark"
            initial={BEFORE}
            poster={AFTER}
            play="once"
            script={commitBeat}
          >
            {(s) => (
              <div className="fb-tx-slot" inert aria-hidden="true">
                <div className="fb-tx-box" data-on={s.on || undefined}>
                  <div className="mb-2 flex items-center justify-between text-[10.5px]">
                    <span className="font-medium text-neutral-400">
                      PostgreSQL TX
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[10.5px]">
                      <span
                        className={cx(
                          "size-1.5 rounded-full transition-colors duration-200",
                          s.on ? "bg-emerald-400" : "bg-blue-400"
                        )}
                      />
                      <States
                        value={s.on ? "committed" : "writing"}
                        align="end"
                        states={{
                          writing: (
                            <span className="text-blue-300">writing…</span>
                          ),
                          committed: (
                            <span className="text-emerald-300">committed</span>
                          ),
                        }}
                      />
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="fb-tx-row">
                      <span className="font-mono text-[11px] text-neutral-200">
                        documents
                      </span>
                      <span className="ml-auto text-[10.5px] text-neutral-400">
                        pending
                      </span>
                      <Check
                        pending={!s.on}
                        on={s.on}
                        size={13}
                        className="shrink-0"
                      />
                    </div>

                    <div className="fb-tx-row">
                      <span className="font-mono text-[11px] text-neutral-200">
                        outbox_events
                      </span>
                      <span className="ml-auto text-[10.5px] text-neutral-400">
                        queued
                      </span>
                      <Check
                        pending={!s.on}
                        on={s.on}
                        size={13}
                        className="shrink-0"
                      />
                    </div>
                  </div>

                  <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-white/8">
                    <div className="fb-tx-bar" />
                  </div>
                </div>
              </div>
            )}
          </PictureStage>
        </div>
      </div>
    </Tile>
  );
}

function RetryTile({ theme }: { theme: "light" | "dark" }) {
  const [picture, width] = usePictureWidth();

  return (
    <Tile
      area="retry"
      lead="Fenced recovery."
      body="UUID v4 fencing tokens and dead-letter quarantine let you retry safely without duplicate vectors."
      picture={
        <div ref={picture} className="fb-picture fb-picture--edge">
          <PictureStage<Beat>
            className="ob-tailwind fb-stage"
            width={width}
            height={176}
            theme={theme}
            initial={BEFORE}
            poster={AFTER}
            play="once"
            script={retryBeat}
          >
            {(s) => (
              <div className="fb-retry-slot" inert aria-hidden="true">
                <div
                  className={cx("fb-retry-card p-3.5", panelSurfaceClassName)}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-black/[0.04] text-neutral-500 dark:bg-white/[0.07] dark:text-neutral-400">
                        <HugeiconsIcon
                          icon={Pdf01Icon}
                          size={15}
                          strokeWidth={1.7}
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-medium text-neutral-900 dark:text-neutral-100">
                          scanned-invoice.pdf
                        </p>
                        <p className="text-[11px] tabular-nums text-neutral-400 dark:text-neutral-500">
                          <States
                            value={s.on ? "done" : "failed"}
                            align="start"
                            states={{
                              failed: "lease timeout · 1.8 MB",
                              done: "token verified · 48 chunks",
                            }}
                          />
                        </p>
                      </div>
                    </div>

                    <States
                      value={s.on ? "ready" : "failed"}
                      align="end"
                      states={{
                        failed: <StatusChip status="failed" />,
                        ready: <StatusChip status="ready" />,
                      }}
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-black/[0.05] pt-2.5 dark:border-white/[0.07]">
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                      <Check
                        pending={!s.on}
                        on={s.on}
                        size={13}
                        className="shrink-0"
                      />
                      <States
                        value={s.on ? "done" : "idle"}
                        align="start"
                        states={{
                          idle: "Ready to requeue",
                          done: "Indexed cleanly",
                        }}
                      />
                    </span>

                    <BoardButton
                      type="button"
                      variant={s.on ? "secondary" : "primary"}
                      size="xs"
                      className="h-6.5 rounded-md px-2.5 text-[11px]"
                      data-on={s.on || undefined}
                    >
                      <States
                        value={s.on ? "done" : "retry"}
                        states={{
                          retry: (
                            <span className="inline-flex items-center gap-1">
                              <HugeiconsIcon
                                icon={RefreshIcon}
                                size={12}
                                strokeWidth={1.9}
                              />
                              <span>Retry</span>
                            </span>
                          ),
                          done: (
                            <span className="inline-flex items-center gap-1">
                              <HugeiconsIcon
                                icon={Tick02Icon}
                                size={12}
                                strokeWidth={2}
                                className="text-emerald-600 dark:text-emerald-400"
                              />
                              <span>Requeued</span>
                            </span>
                          ),
                        }}
                      />
                    </BoardButton>
                  </div>
                </div>
              </div>
            )}
          </PictureStage>
        </div>
      }
    />
  );
}

function ProjectsStackTile({ theme }: { theme: "light" | "dark" }) {
  const [picture, width] = usePictureWidth();

  return (
    <Tile
      area="projects"
      lead="Scoped by project."
      body="Isolated folders keep each team’s documents and search boundaries separate."
      picture={
        <div ref={picture} className="fb-picture fb-picture--edge">
          <PictureStage<Beat>
            className="ob-tailwind fb-stage"
            width={width}
            height={176}
            theme={theme}
            initial={BEFORE}
            poster={AFTER}
            play="once"
            script={projectsBeat}
          >
            {(s) => (
              <div
                className="fb-stack"
                data-on={s.on || undefined}
                inert
                aria-hidden="true"
              >
                <div
                  className={cx(
                    "fb-stack-card fb-stack-card--back",
                    panelSurfaceClassName
                  )}
                >
                  <div className="flex items-center justify-between text-[11px] text-neutral-400 dark:text-neutral-500">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <HugeiconsIcon
                        icon={Folder01Icon}
                        size={13}
                        strokeWidth={1.7}
                      />
                      <span>Compliance Q4</span>
                    </span>
                    <span className="tabular-nums">9 PDFs</span>
                  </div>
                </div>

                <div
                  className={cx(
                    "fb-stack-card fb-stack-card--mid",
                    panelSurfaceClassName
                  )}
                >
                  <div className="flex items-center justify-between text-[11.5px] text-neutral-600 dark:text-neutral-300">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <HugeiconsIcon
                        icon={Folder01Icon}
                        size={13}
                        strokeWidth={1.7}
                        className="text-neutral-400"
                      />
                      <span>Legal Contracts</span>
                    </span>
                    <span className="tabular-nums text-neutral-400">
                      6 PDFs
                    </span>
                  </div>
                </div>

                <div
                  className={cx(
                    "fb-stack-card fb-stack-card--front p-3.5",
                    panelSurfaceClassName
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[13px] font-medium text-neutral-900 dark:text-neutral-100">
                      <span className="flex size-6 items-center justify-center rounded-lg bg-linear-to-b from-accent-500 to-accent-600 text-white">
                        <HugeiconsIcon
                          icon={Folder02Icon}
                          size={13}
                          strokeWidth={1.8}
                        />
                      </span>
                      <span>Engineering Specs</span>
                    </span>
                    <span className="rounded-full bg-accent-50 px-2 py-0.5 text-[10.5px] font-medium text-accent-700 dark:bg-accent-950/60 dark:text-accent-300">
                      Active
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
                    <span className="inline-flex items-center gap-1.5">
                      <HugeiconsIcon
                        icon={Pdf01Icon}
                        size={13}
                        strokeWidth={1.7}
                        className="text-neutral-400"
                      />
                      <span className="tabular-nums">
                        14 PDFs · isolated index
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            )}
          </PictureStage>
        </div>
      }
    />
  );
}

const CHUNK_SIGNALS = [
  { id: "src-0", label: "Paragraphs" },
  { id: "src-1", label: "1,000ch span" },
  { id: "src-2", label: "Page spans" },
] as const;

function PipelineDiagramTile({ theme }: { theme: "light" | "dark" }) {
  const [picture, width] = usePictureWidth();

  return (
    <Tile
      area="pipeline"
      lead="Page-aware chunking."
      body="Paragraph boundaries and page ranges stay attached inside the 768d HNSW index."
      picture={
        <div ref={picture} className="fb-picture fb-picture--edge">
          <PictureStage<Beat>
            className="ob-tailwind fb-stage"
            width={width}
            height={176}
            theme={theme}
            initial={BEFORE}
            poster={AFTER}
            play="once"
            script={pipelineBeat}
          >
            {(s, rect) => {
              const rightEdge = (r: Rect) => ({
                x: r.x + r.width,
                y: r.y + r.height / 2,
              });
              const leftEdge = (r: Rect) => ({
                x: r.x,
                y: r.y + r.height / 2,
              });
              const targetRect = rect("hnsw-target");

              return (
                <div className="fb-diagram" inert aria-hidden="true">
                  <div className="fb-diagram-sources">
                    {CHUNK_SIGNALS.map((sig) => (
                      <div
                        key={sig.id}
                        data-target={sig.id}
                        className={cx(
                          "fb-diagram-node px-2.5 py-1.5 text-[11px] font-medium text-neutral-700 dark:text-neutral-200",
                          panelSurfaceClassName
                        )}
                      >
                        {sig.label}
                      </div>
                    ))}
                  </div>

                  <div
                    data-target="hnsw-target"
                    data-on={s.on || undefined}
                    className={cx(
                      "fb-diagram-target flex flex-col justify-center px-3 py-2.5",
                      panelSurfaceClassName
                    )}
                  >
                    <span className="text-[10.5px] font-medium text-accent-600 dark:text-accent-400">
                      pgvector
                    </span>
                    <span className="mt-0.5 text-[12px] font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
                      768d HNSW
                    </span>
                  </div>

                  {targetRect &&
                    CHUNK_SIGNALS.map((sig) => {
                      const from = rect(sig.id);
                      return from ? (
                        <Connector
                          key={sig.id}
                          from={rightEdge(from)}
                          to={leftEdge(targetRect)}
                          route="step"
                          show={s.on}
                          className="fb-connector"
                        />
                      ) : null;
                    })}
                </div>
              );
            }}
          </PictureStage>
        </div>
      }
    />
  );
}

export function FeaturesBento() {
  const theme = useThemeMode();

  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="bg-white py-16 sm:py-24 dark:bg-[#0a0a0a]"
    >
      <div className="mx-auto w-full max-w-265 px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="features-heading"
            className="text-balance font-medium tracking-[-0.03em] leading-[1.12] text-[clamp(1.625rem,1.1rem+1.8vw,2.375rem)] text-neutral-900 dark:text-neutral-50"
          >
            Built so uploads never silently fail.
          </h2>
          <p className="mx-auto mt-3.5 max-w-[52ch] text-pretty text-[15px] leading-[1.58] text-neutral-500 sm:text-[16.5px] dark:text-neutral-400">
            Transactional database state, fenced background indexing, and clean
            project boundaries keep every answer backed by its source.
          </p>
        </div>

        <div className="fb-bento mt-10 sm:mt-12" data-theme={theme}>
          <div className="fb-grid">
            <IngestionTile theme={theme} />
            <CommitStatTile />
            <RetryTile theme={theme} />
            <ProjectsStackTile theme={theme} />
            <PipelineDiagramTile theme={theme} />
          </div>
        </div>
      </div>
    </section>
  );
}
