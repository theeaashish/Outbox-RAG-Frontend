"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowDown01Icon,
  ArrowRight01Icon,
  ArrowRight02Icon,
  ArrowUp02Icon,
  Copy01Icon,
  File01Icon,
  Folder01Icon,
  Folder02Icon,
  Infinity01Icon,
  PauseIcon,
  Pdf01Icon,
  PlayIcon,
  RefreshIcon,
  Search01Icon,
  StopIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from "@hugeicons/core-free-icons";
import { BoardButton, LogoIcon, cx, useThemeMode } from "@repo/ui";
import { DitherAvatar } from "@/app/(dashboard)/_components/sidebar/dither-avatar";
import { RoundedSidebarIcon } from "@/app/(dashboard)/_components/sidebar/rounded-sidebar-icon";
import { panelSurfaceClassName } from "@/app/(dashboard)/_components/panel";
import {
  MatchScoreBadge,
  SourcesPanel,
  SourcesTrigger,
} from "@/app/(dashboard)/_components/sources-drawer";
import type { ChatSource } from "@/features/chat";
import {
  Collapse,
  Stage,
  useReducedMotion,
  Stream,
  type Act,
  type Layout,
} from "@/components/stageshow-kit";
import "./outbox-stage.css";

const Q1 = "How are PDF uploads indexed?";
const A1_PREFIX =
  "Each upload writes Document and OutboxEvent rows in one PostgreSQL transaction before background workers index 768d vectors into pgvector";

const Q2 = "What prevents duplicate indexing?";
const A2 =
  "Workers claim each job with SELECT … FOR UPDATE and verify a UUID v4 fencing token before committing chunks.";
const A2_WORDS = A2.split(" ").length;

const TURN2_SOURCES: ChatSource[] = [
  {
    citation: 1,
    is_cited: true,
    document_id: "doc-2",
    document_name: "architecture-spec.pdf",
    chunk_index: 3,
    page_start: 4,
    score: 0.92,
  },
  {
    citation: 2,
    is_cited: true,
    document_id: "doc-3",
    document_name: "pgvector-schema.pdf",
    chunk_index: 7,
    page_start: 9,
    score: 0.89,
  },
];

const noop = () => {};

type SceneState = {
  focused: boolean;
  draft: string;
  sent: boolean;
  status: "idle" | "routing" | "retrieved";
  phase: "idle" | "answer";
  words: number;
  sources: boolean;
  hoveredCite: number | null;
  drawerOpen: boolean;
  highlightedCitation: number | null;
  resetting: boolean;
};

const INITIAL_STATE: SceneState = {
  focused: false,
  draft: "",
  sent: false,
  status: "idle",
  phase: "idle",
  words: 0,
  sources: false,
  hoveredCite: null,
  drawerOpen: false,
  highlightedCitation: null,
  resetting: false,
};

const POSTER_STATE: SceneState = {
  focused: false,
  draft: "",
  sent: true,
  status: "retrieved",
  phase: "answer",
  words: A2_WORDS,
  sources: true,
  hoveredCite: null,
  drawerOpen: true,
  highlightedCitation: 1,
  resetting: false,
};

const REST = {
  wide: { x: 960, y: 270 },
  compact: { x: 318, y: 316 },
};
const WALKTHROUGH_CURSOR = { at: REST, style: "real", ripple: true } as const;

async function script(a: Act<SceneState>) {
  await a.wait(480);

  await a.move({ at: "composer", x: 0.28, y: 0.45 });
  await a.click();
  await a.set({ focused: true });
  await a.wait(110);
  await a.type("draft", Q2, { interval: 22 });
  await a.wait(180);

  await a.move({ at: "send", x: 0.5, y: 0.5 });
  await a.click("send");
  await a.set({
    sent: true,
    draft: "",
    focused: false,
    status: "routing",
  });

  await a.wait(640);
  await a.set({ status: "retrieved", phase: "answer" });
  await a.wait(120);

  for (let i = 1; i <= A2_WORDS; i++) {
    a.put({ words: i });
    await a.wait(26);
  }

  await a.wait(150);
  await a.set({ sources: true });
  await a.wait(320);

  await a.move({ at: "cite-1", x: 0.85, y: 0.5 });
  await a.set({ hoveredCite: 1 });
  await a.wait(680);

  await a.click({ at: "cite-1", x: 0.85, y: 0.5 });
  await a.set({
    hoveredCite: null,
    drawerOpen: true,
    highlightedCitation: 1,
  });

  await a.move("rest");
  await a.wait(2600);

  // Let the drawer close before collapsing the answer and resetting the scene.
  await a.set({ drawerOpen: false, highlightedCitation: null });
  await a.wait(200);
  await a.set({ resetting: true });
  await a.wait(260);
  a.snap(INITIAL_STATE);
  await a.wait(400);
}

function StaticActionIcons() {
  return (
    <div
      className="flex items-center gap-0.5 text-neutral-400 dark:text-neutral-500"
      aria-hidden="true"
    >
      <span className="flex size-6 items-center justify-center rounded-md">
        <HugeiconsIcon icon={Copy01Icon} size={13} strokeWidth={1.7} />
      </span>
      <span className="flex size-6 items-center justify-center rounded-md">
        <HugeiconsIcon icon={ThumbsUpIcon} size={13} strokeWidth={1.7} />
      </span>
      <span className="flex size-6 items-center justify-center rounded-md">
        <HugeiconsIcon icon={ThumbsDownIcon} size={13} strokeWidth={1.7} />
      </span>
      <span className="flex size-6 items-center justify-center rounded-md">
        <HugeiconsIcon icon={RefreshIcon} size={13} strokeWidth={1.7} />
      </span>
    </div>
  );
}

function InlineCitationBadge({
  citation,
  active = false,
  hovered = false,
  targetName,
}: {
  citation: number;
  active?: boolean;
  hovered?: boolean;
  targetName?: string;
}) {
  return (
    <span
      data-target={targetName}
      data-cursor={targetName ? "pointer" : undefined}
      data-hovered={hovered || undefined}
      data-active={active || undefined}
      className={cx(
        "ob-cite-pill mx-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-md px-1 align-[0.08em] text-[10px] font-medium leading-none tabular-nums select-none transition-colors",
        active
          ? "bg-accent-600 text-white dark:bg-accent-500"
          : "bg-accent-50/90 text-accent-700 dark:bg-accent-950/60 dark:text-accent-300"
      )}
    >
      {citation}
    </span>
  );
}

function StageSidebar() {
  return (
    <aside
      className="flex h-full w-56 shrink-0 select-none flex-col justify-between px-2 py-2.5 text-left"
      inert
      aria-hidden="true"
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-1">
          <div className="inline-flex items-center gap-2 py-0.5">
            <LogoIcon className="size-[22px] shrink-0" />
            <span className="text-[14.5px] font-semibold tracking-[-0.02em] text-neutral-900 dark:text-neutral-100">
              Outbox
            </span>
          </div>
          <span className="flex size-7 items-center justify-center rounded-lg text-neutral-400 dark:text-neutral-500">
            <RoundedSidebarIcon side="left" className="size-[18px]" />
          </span>
        </div>

        <div className="flex h-8 items-center justify-between rounded-lg bg-black/[0.04] px-2.5 text-[12.5px] text-neutral-500 dark:bg-white/[0.05] dark:text-neutral-400">
          <span className="inline-flex items-center gap-1.5">
            <HugeiconsIcon icon={Search01Icon} size={14} strokeWidth={1.75} />
            <span>Search</span>
          </span>
          <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
            ⌘K
          </span>
        </div>

        <div className="flex flex-col gap-0.5">
          <div className="flex h-[30px] items-center gap-2 rounded-lg px-2 text-[12.5px] font-medium text-neutral-600 dark:text-neutral-300">
            <HugeiconsIcon
              icon={Add01Icon}
              size={15}
              strokeWidth={1.65}
              className="text-neutral-400 dark:text-neutral-500"
            />
            <span>New project</span>
          </div>
        </div>

        <div className="flex flex-col gap-0.5 pt-1.5">
          <span className="px-2 pb-0.5 text-[11.5px] font-medium text-neutral-500 dark:text-neutral-400">
            Projects
          </span>

          <div className="flex flex-col gap-0.5">
            <div className="flex h-[30px] items-center gap-2 rounded-lg px-2 text-[12.5px] font-medium text-neutral-800 dark:text-neutral-200">
              <HugeiconsIcon
                icon={Folder02Icon}
                size={15}
                strokeWidth={1.65}
                className="shrink-0 text-neutral-500 dark:text-neutral-400"
              />
              <span className="truncate">Research Docs</span>
            </div>

            <div className="ml-3 flex flex-col gap-0.5 border-l border-black/[0.07] pl-2 dark:border-white/[0.08]">
              <div className="flex h-[28px] items-center justify-between rounded-lg bg-linear-to-b from-accent-500 to-accent-600 px-2 text-[12px] font-medium text-white shadow-nav-selected">
                <span className="truncate">Upload &amp; indexing</span>
                <span className="shrink-0 pl-1 text-[10.5px] tabular-nums text-white/80">
                  2m
                </span>
              </div>
              <div className="flex h-[28px] items-center justify-between rounded-lg px-2 text-[12px] text-neutral-600 dark:text-neutral-400">
                <span className="truncate">Lease ownership</span>
                <span className="shrink-0 pl-1 text-[10.5px] tabular-nums text-neutral-400 dark:text-neutral-500">
                  1h
                </span>
              </div>
              <div className="flex h-[28px] items-center gap-1.5 rounded-lg px-2 text-[11.5px] text-neutral-500 dark:text-neutral-400">
                <HugeiconsIcon
                  icon={Pdf01Icon}
                  size={13}
                  strokeWidth={1.7}
                  className="shrink-0 text-neutral-400 dark:text-neutral-500"
                />
                <span className="truncate">3 PDFs indexed</span>
              </div>
            </div>

            <div className="mt-0.5 flex h-[30px] items-center gap-2 rounded-lg px-2 text-[12.5px] font-medium text-neutral-600 dark:text-neutral-400">
              <HugeiconsIcon
                icon={Folder01Icon}
                size={15}
                strokeWidth={1.65}
                className="shrink-0 text-neutral-400 dark:text-neutral-500"
              />
              <span className="truncate">Compliance Audit</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-lg px-2 py-1.5">
        <DitherAvatar seed="alex@outbox.local" size={22} />
        <span className="truncate text-[12.5px] font-medium text-neutral-800 dark:text-neutral-200">
          Alex
        </span>
      </div>
    </aside>
  );
}

// This walkthrough is inert. Keep the scripted cursor targets without
// mounting dashboard popovers, form handlers or a textarea measurement loop.
function StageComposer({
  state,
  compact,
}: {
  state: SceneState;
  compact: boolean;
}) {
  const busy =
    state.status === "routing" ||
    (state.phase === "answer" && state.words < A2_WORDS);
  // The scripted question wraps after "What prevents du" in the 358px scene.
  const multiline = compact && state.draft.length > 16;

  return (
    <>
      <div
        data-target="composer"
        data-cursor="ibeam"
        data-stage-focused={state.focused || undefined}
        className={cx(
          "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center border border-black/[0.08] bg-white transition-[border-color,border-radius,padding] duration-150 ease-out dark:border-white/[0.1] dark:bg-transparent",
          multiline
            ? "gap-y-2 rounded-2xl p-2 sm:p-2.5"
            : "gap-x-1.5 rounded-[28px] p-1.5"
        )}
      >
        <span className="grid size-7 place-items-center rounded-full text-neutral-500 dark:text-neutral-400">
          <HugeiconsIcon icon={Add01Icon} size={15} strokeWidth={1.8} />
        </span>
        <span
          className={cx(
            "truncate text-[13.5px] text-neutral-900 dark:text-neutral-100",
            multiline
              ? "col-span-3 row-start-1 px-2 py-1 leading-relaxed"
              : "px-1 leading-snug"
          )}
        >
          {state.draft || (
            <span className="text-neutral-400 dark:text-neutral-500">
              <span className="ob-wide-placeholder">
                Ask questions about your project PDFs…
              </span>
              <span className="ob-compact-placeholder">Ask…</span>
            </span>
          )}
        </span>
        <span className="col-start-3 flex items-center gap-1.5">
          <span className="flex items-center gap-1 px-2 text-xs font-medium text-neutral-600 dark:text-neutral-300">
            Gemini 2.5{" "}
            <HugeiconsIcon
              icon={ArrowDown01Icon}
              size={12}
              strokeWidth={1.8}
              className="text-neutral-400"
            />
          </span>
          <BoardButton
            data-target="send"
            data-cursor="pointer"
            type="button"
            size="small"
            variant="primary"
            disabled={!busy && !state.draft}
            iconOnly
            aria-label={busy ? "Stop generation" : "Send message"}
            className="size-7 rounded-full"
          >
            {busy ? (
              <HugeiconsIcon icon={StopIcon} size={11} fill="currentColor" />
            ) : (
              <HugeiconsIcon icon={ArrowUp02Icon} size={15} strokeWidth={2} />
            )}
          </BoardButton>
        </span>
      </div>
      <div className="mt-2 flex items-center justify-between px-2 text-xs font-medium text-neutral-500 dark:text-neutral-400">
        <span className="flex items-center gap-1.5">
          <HugeiconsIcon
            icon={Folder01Icon}
            size={13.5}
            strokeWidth={1.7}
            className="text-neutral-400"
          />{" "}
          Research Docs
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            size={12}
            strokeWidth={1.8}
            className="text-neutral-400"
          />
        </span>
        <span className="flex items-center gap-1.5">
          <HugeiconsIcon
            icon={Infinity01Icon}
            size={13.5}
            strokeWidth={1.7}
            className="text-neutral-400"
          />{" "}
          Chat
        </span>
      </div>
    </>
  );
}

function Scene({
  state,
  layout,
  paused,
  onTogglePause,
  showPause,
}: {
  state: SceneState;
  layout: Layout;
  paused: boolean;
  onTogglePause: () => void;
  showPause: boolean;
}) {
  const isCompact = layout === "compact";
  return (
    <div
      className={cx(
        "ob-shell flex h-full w-full gap-2 overflow-hidden rounded-[22px] border border-black/[0.07] bg-[#f5f5f4] p-2 text-left",
        "dark:border-white/[0.07] dark:bg-[#0a0a0a]"
      )}
    >
      {!isCompact && <StageSidebar />}

      <div
        className={cx(
          "relative flex min-w-0 flex-1 flex-col overflow-hidden",
          panelSurfaceClassName
        )}
      >
        <header className="flex h-11 shrink-0 select-none items-center justify-between gap-2 px-4 text-xs">
          <div
            className="flex min-w-0 items-center gap-1.5 text-neutral-500 dark:text-neutral-400"
            inert
          >
            {!isCompact && (
              <span className="ob-project-path flex min-w-0 items-center gap-1.5">
                <span className="flex items-center gap-1.5 truncate font-medium text-neutral-600 dark:text-neutral-300">
                  <HugeiconsIcon
                    icon={Folder02Icon}
                    size={14}
                    strokeWidth={1.7}
                    className="shrink-0 text-neutral-400"
                  />
                  <span className="truncate">Research Docs</span>
                </span>
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={13}
                  strokeWidth={1.7}
                  className="shrink-0 text-neutral-400"
                  aria-hidden="true"
                />
              </span>
            )}
            <span className="truncate font-medium text-neutral-900 dark:text-neutral-100">
              Upload &amp; indexing
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {showPause && (
              <button
                type="button"
                onClick={onTogglePause}
                aria-label={
                  paused
                    ? "Play product walkthrough"
                    : "Pause product walkthrough"
                }
                className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-neutral-400 transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-black/[0.045] hover:text-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 active:scale-95 dark:hover:bg-white/[0.06] dark:hover:text-neutral-200"
              >
                {paused ? (
                  <HugeiconsIcon
                    icon={PlayIcon}
                    size={13}
                    fill="currentColor"
                    className="translate-x-[0.5px]"
                    aria-hidden="true"
                  />
                ) : (
                  <HugeiconsIcon
                    icon={PauseIcon}
                    size={13}
                    fill="currentColor"
                    aria-hidden="true"
                  />
                )}
              </button>
            )}
          </div>
        </header>

        <div
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          inert
          aria-hidden="true"
        >
          <div className="mx-auto flex min-h-0 w-full max-w-150 flex-1 flex-col justify-center px-4 py-2 sm:px-6">
            <div className="flex flex-col gap-5">
              <Collapse open={!isCompact || !state.sent}>
                <div className="flex flex-col gap-3">
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-[18px] bg-black/[0.045] px-3.5 py-2 text-[13.5px] leading-relaxed text-neutral-900 dark:bg-white/[0.08] dark:text-neutral-100">
                      {Q1}
                    </div>
                  </div>

                  <div className="w-full text-[13.5px] leading-relaxed text-neutral-800 dark:text-neutral-200">
                    <p>
                      {A1_PREFIX}
                      <InlineCitationBadge citation={1} />.
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <SourcesTrigger
                        count={1}
                        open={false}
                        panelId="stage-turn-1-sources"
                        onToggle={noop}
                      />
                      <StaticActionIcons />
                    </div>
                  </div>
                </div>
              </Collapse>

              <div className="ob-turn-live" data-resetting={state.resetting}>
                <Collapse open={state.sent} reveal="drop" from="below">
                  <div className="flex flex-col gap-3">
                    <div className="flex justify-end">
                      <div className="max-w-[85%] rounded-[18px] bg-black/[0.045] px-3.5 py-2 text-[13.5px] leading-relaxed text-neutral-900 dark:bg-white/[0.08] dark:text-neutral-100">
                        {Q2}
                      </div>
                    </div>

                    <div className="relative w-full text-[13.5px] leading-relaxed text-neutral-800 dark:text-neutral-200">
                      {state.status === "routing" && (
                        <div className="inline-flex items-center gap-2 py-1 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                          <span className="inline-flex items-center gap-1">
                            <span className="size-1.5 animate-pulse rounded-full bg-accent-500" />
                            <span className="size-1.5 animate-pulse rounded-full bg-accent-500 [animation-delay:200ms]" />
                            <span className="size-1.5 animate-pulse rounded-full bg-accent-500 [animation-delay:400ms]" />
                          </span>
                          <span>Searching sources…</span>
                        </div>
                      )}

                      <Collapse open={state.phase === "answer"}>
                        <div>
                          <div className="relative">
                            <p>
                              <Stream text={A2} count={state.words} />
                              {state.sources && (
                                <>
                                  {" "}
                                  <InlineCitationBadge
                                    citation={1}
                                    targetName="cite-1"
                                    hovered={state.hoveredCite === 1}
                                    active={state.highlightedCitation === 1}
                                  />
                                  <InlineCitationBadge citation={2} />
                                </>
                              )}
                            </p>

                            <div
                              className={cx(
                                "ob-cite-popover absolute bottom-full left-0 z-20 mb-2 w-72 rounded-xl border border-black/[0.07] bg-white p-3 text-xs shadow-[0_8px_24px_-6px_rgb(0_0_0/0.12)]",
                                "dark:border-white/[0.08] dark:bg-[#1b1b1b] dark:text-neutral-200"
                              )}
                              data-open={state.hoveredCite === 1}
                            >
                              <div className="flex items-start gap-2">
                                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-black/[0.045] text-neutral-600 dark:bg-white/[0.07] dark:text-neutral-300">
                                  <HugeiconsIcon
                                    icon={File01Icon}
                                    size={12}
                                    strokeWidth={1.7}
                                  />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-medium text-neutral-900 dark:text-neutral-100">
                                    architecture-spec.pdf
                                  </p>
                                  <div className="mt-1 flex items-center gap-1.5 text-[10.5px] tabular-nums text-neutral-500 dark:text-neutral-400">
                                    <span className="rounded bg-black/[0.045] px-1.5 py-0.5 font-medium dark:bg-white/[0.07]">
                                      Chunk 4
                                    </span>
                                    <span className="rounded bg-black/[0.045] px-1.5 py-0.5 font-medium dark:bg-white/[0.07]">
                                      p. 4
                                    </span>
                                    <MatchScoreBadge score={0.92} />
                                  </div>
                                </div>
                              </div>
                              <div className="mt-2 flex items-center justify-between pt-1.5 text-[11px] font-medium text-accent-600 dark:text-accent-400">
                                <span>View in sources</span>
                                <HugeiconsIcon
                                  icon={ArrowRight02Icon}
                                  size={13}
                                  strokeWidth={1.8}
                                />
                              </div>
                            </div>
                          </div>

                          {state.sources && (
                            <div className="ob-fade-in">
                              <div className="mt-2 flex flex-wrap items-center gap-3">
                                <SourcesTrigger
                                  count={TURN2_SOURCES.length}
                                  open={state.drawerOpen}
                                  panelId="stage-turn-2-sources"
                                  onToggle={noop}
                                />
                                <StaticActionIcons />
                              </div>

                              <SourcesPanel
                                messageId="stage-turn-2"
                                panelId="stage-turn-2-sources"
                                sources={TURN2_SOURCES}
                                open={state.drawerOpen}
                                highlightedCitation={state.highlightedCitation}
                              />
                            </div>
                          )}
                        </div>
                      </Collapse>
                    </div>
                  </div>
                </Collapse>
              </div>
            </div>
          </div>

          <div className="mx-auto w-full max-w-150 shrink-0 px-4 pt-1 pb-3.5 sm:px-6 sm:pb-4">
            <StageComposer state={state} compact={isCompact} />
          </div>
        </div>
      </div>

      <span
        data-target="rest"
        style={{
          position: "absolute",
          left: REST[layout].x,
          top: REST[layout].y,
        }}
      />
    </div>
  );
}

export function OutboxStage() {
  const theme = useThemeMode();
  const reducedMotion = useReducedMotion();
  const [paused, setPaused] = useState(false);

  return (
    <div className="ob-stage" data-theme={theme}>
      <Stage<SceneState>
        className="ob-tailwind"
        width={1060}
        height={600}
        compact={{ below: 640, width: 358, height: 504 }}
        theme={theme}
        greys="cool"
        initial={INITIAL_STATE}
        poster={POSTER_STATE}
        script={script}
        paused={paused}
        cursor={WALKTHROUGH_CURSOR}
        play="loop"
      >
        {(state, _rect, layout) => (
          <Scene
            state={state}
            layout={layout}
            paused={paused}
            onTogglePause={() => setPaused((prev) => !prev)}
            showPause={!reducedMotion}
          />
        )}
      </Stage>
    </div>
  );
}
