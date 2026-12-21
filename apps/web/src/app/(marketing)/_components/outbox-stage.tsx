"use client";

import { useState } from "react";
import {
  RiAddLine,
  RiArrowRightLine,
  RiArrowRightSLine,
  RiFileCopyLine,
  RiFilePdfLine,
  RiFileTextLine,
  RiFolder6Line,
  RiFolderOpenLine,
  RiPauseMiniFill,
  RiPlayMiniFill,
  RiRestartLine,
  RiSearchLine,
  RiSideBarFill,
  RiThumbDownLine,
  RiThumbUpLine,
} from "@remixicon/react";
import {
  ArrowUp,
  ChevronDown,
  Folder,
  Infinity as InfinityIcon,
  Plus,
  Square,
} from "lucide-react";
import { BoardAvatar, BoardButton, LogoIcon, cx, useThemeMode } from "@repo/ui";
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
      className="flex items-center gap-0.5 text-zinc-400 dark:text-zinc-500"
      aria-hidden="true"
    >
      <span className="flex size-6 items-center justify-center rounded-md">
        <RiFileCopyLine className="size-3.5" />
      </span>
      <span className="flex size-6 items-center justify-center rounded-md">
        <RiThumbUpLine className="size-3.5" />
      </span>
      <span className="flex size-6 items-center justify-center rounded-md">
        <RiThumbDownLine className="size-3.5" />
      </span>
      <span className="flex size-6 items-center justify-center rounded-md">
        <RiRestartLine className="size-3.5" />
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
        "ob-cite-pill mx-0.5 inline-flex min-w-4 h-4 items-center justify-center rounded-md px-1 font-mono text-[10px] font-medium leading-none align-[0.08em] select-none transition-colors",
        active
          ? "bg-accent-600 text-white ring-1 ring-accent-600 dark:bg-accent-500 dark:ring-accent-500"
          : "bg-accent-50/90 text-accent-700 ring-1 ring-accent-200/80 dark:bg-accent-950/60 dark:text-accent-300 dark:ring-accent-800/60"
      )}
    >
      {citation}
    </span>
  );
}

function StageSidebar() {
  return (
    <aside
      className={cx(
        "flex h-full w-56 shrink-0 select-none flex-col justify-between p-3 text-left",
        panelSurfaceClassName
      )}
      inert
      aria-hidden="true"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-2 px-1 py-0.5">
            <LogoIcon className="size-5.5 shrink-0" />
            <span className="text-[14px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              Outbox
            </span>
          </div>
          <span className="text-zinc-400">
            <RiSideBarFill className="size-4.5 -scale-x-100" />
          </span>
        </div>

        <div className="flex h-8 items-center justify-between rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-2.5 text-xs text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-500">
          <span className="inline-flex items-center gap-1.5">
            <RiSearchLine className="size-3.5" />
            <span>Search chats</span>
          </span>
          <kbd className="font-mono text-[10px] text-zinc-400/90">⌘L</kbd>
        </div>

        <div className="flex flex-col gap-0.5">
          <div className="flex h-8 items-center gap-2 rounded-xl px-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
            <RiAddLine className="size-4 text-zinc-400" />
            <span>New Project</span>
          </div>
        </div>

        <div className="flex flex-col gap-1 pt-0.5">
          <span className="px-2 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
            Projects
          </span>

          <div className="flex flex-col gap-0.5">
            <div className="flex h-8 items-center gap-2 rounded-xl px-2 text-xs font-medium text-zinc-700 dark:text-zinc-200">
              <RiFolderOpenLine className="size-4 shrink-0 text-zinc-500" />
              <span className="truncate">Research Docs</span>
            </div>

            <div className="ml-3 flex flex-col gap-0.5 border-l border-zinc-200/80 pl-2 dark:border-zinc-800">
              <div className="flex h-7 items-center justify-between rounded-lg bg-linear-to-b from-accent-500 to-accent-600 px-2 text-xs font-medium text-white shadow-nav-selected">
                <span className="truncate">Upload &amp; indexing</span>
                <span className="shrink-0 pl-1 text-[10px] tabular-nums text-white/80">
                  2m
                </span>
              </div>
              <div className="flex h-7 items-center justify-between rounded-lg px-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="truncate">Lease ownership</span>
                <span className="shrink-0 pl-1 text-[10px] tabular-nums text-zinc-400">
                  1h
                </span>
              </div>
              <div className="mt-0.5 flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                <RiFilePdfLine className="size-3.5 shrink-0 text-rose-500" />
                <span className="truncate">3 PDFs indexed</span>
              </div>
            </div>

            <div className="mt-0.5 flex h-8 items-center gap-2 rounded-xl px-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
              <RiFolder6Line className="size-4 shrink-0 text-zinc-400" />
              <span className="truncate">Compliance Audit</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5 rounded-xl bg-zinc-100/80 px-2.5 py-2 dark:bg-zinc-800/60">
        <BoardAvatar
          size="sm"
          color="blue"
          initials="JD"
          className="bg-linear-to-b from-accent-500 to-accent-600 text-[11px] font-semibold text-white"
        />
        <div className="flex min-w-0 flex-col leading-tight">
          <span className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
            John Doe
          </span>
          <span className="truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
            Engineering
          </span>
        </div>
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
          "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center border border-zinc-200/70 bg-white/95 shadow-[0_2px_8px_rgba(0,0,0,0.04),0_12px_24px_-8px_rgba(0,0,0,0.06)] transition-[box-shadow,border-radius,padding] duration-150 ease-out dark:border-zinc-800/80 dark:bg-zinc-900/95 dark:shadow-[0_4px_20px_rgba(0,0,0,0.4)]",
          multiline
            ? "gap-y-2 rounded-2xl p-2 sm:p-2.5"
            : "gap-x-1.5 rounded-[28px] p-1.5"
        )}
      >
        <span className="grid size-8 place-items-center rounded-full bg-zinc-100/90 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
          <Plus className="size-4" />
        </span>
        <span
          className={cx(
            "truncate text-sm text-zinc-900 dark:text-zinc-100",
            multiline
              ? "col-span-3 row-start-1 px-2 py-1 leading-relaxed"
              : "px-1 leading-snug"
          )}
        >
          {state.draft || (
            <span className="text-zinc-400 dark:text-zinc-500">
              <span className="ob-wide-placeholder">
                Ask questions about your project PDFs…
              </span>
              <span className="ob-compact-placeholder">Ask…</span>
            </span>
          )}
        </span>
        <span className="col-start-3 flex items-center gap-1.5">
          <span className="flex items-center gap-1 px-2.5 text-xs font-medium text-zinc-600 dark:text-zinc-300">
            Gemini 2.5 <ChevronDown className="size-3 text-zinc-400" />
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
            className="size-8 rounded-full"
          >
            {busy ? (
              <Square className="size-3 fill-current" />
            ) : (
              <ArrowUp className="size-4" strokeWidth={2.2} />
            )}
          </BoardButton>
        </span>
      </div>
      <div className="mt-2 flex items-center justify-between px-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
        <span className="flex items-center gap-1.5">
          <Folder className="size-3.5 text-zinc-400" /> Research Docs
          <ChevronDown className="size-3 text-zinc-400" />
        </span>
        <span className="flex items-center gap-1.5">
          <InfinityIcon className="size-3.5 text-zinc-400" /> Chat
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
        "ob-shell flex h-full w-full gap-2 overflow-hidden rounded-3xl border border-zinc-200/80 bg-zinc-100/80 p-2 text-left",
        "dark:border-zinc-800/80 dark:bg-zinc-950/90"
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
            className="flex min-w-0 items-center gap-1.5 text-zinc-500 dark:text-zinc-400"
            inert
          >
            {!isCompact && (
              <span className="ob-project-path flex min-w-0 items-center gap-1.5">
                <span className="flex items-center gap-1.5 truncate font-medium text-zinc-600 dark:text-zinc-300">
                  <RiFolderOpenLine className="size-3.5 shrink-0 text-zinc-400" />
                  <span className="truncate">Research Docs</span>
                </span>
                <RiArrowRightSLine
                  className="size-3.5 shrink-0 text-zinc-400"
                  aria-hidden="true"
                />
              </span>
            )}
            <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">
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
                className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-zinc-100 hover:text-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 active:scale-95 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                {paused ? (
                  <RiPlayMiniFill
                    className="size-4 translate-x-[0.5px]"
                    aria-hidden="true"
                  />
                ) : (
                  <RiPauseMiniFill className="size-4" aria-hidden="true" />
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
                    <div className="max-w-[85%] rounded-3xl bg-zinc-100/90 px-4 py-2 text-[13.5px] leading-relaxed text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
                      {Q1}
                    </div>
                  </div>

                  <div className="w-full text-[13.5px] leading-relaxed text-zinc-800 dark:text-zinc-200">
                    <p>
                      {A1_PREFIX}
                      <InlineCitationBadge citation={1} />.
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <SourcesTrigger
                        count={1}
                        open={false}
                        panelId="stage-turn-1-sources"
                        onToggle={noop}
                      />
                      <span className="h-3.5 w-px bg-zinc-200 dark:bg-zinc-800" />
                      <StaticActionIcons />
                    </div>
                  </div>
                </div>
              </Collapse>

              <div className="ob-turn-live" data-resetting={state.resetting}>
                <Collapse open={state.sent} reveal="drop" from="below">
                  <div className="flex flex-col gap-3">
                    <div className="flex justify-end">
                      <div className="max-w-[85%] rounded-3xl bg-zinc-100/90 px-4 py-2 text-[13.5px] leading-relaxed text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
                        {Q2}
                      </div>
                    </div>

                    <div className="relative w-full text-[13.5px] leading-relaxed text-zinc-800 dark:text-zinc-200">
                      {state.status === "routing" && (
                        <div className="inline-flex items-center gap-2 py-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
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
                                "ob-cite-popover absolute bottom-full left-0 z-20 mb-2 w-72 rounded-xl border border-zinc-200/80 bg-white p-3 text-xs shadow-lg",
                                "dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                              )}
                              data-open={state.hoveredCite === 1}
                            >
                              <div className="flex items-start gap-2">
                                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                                  <RiFileTextLine className="size-3.5" />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                                    architecture-spec.pdf
                                  </p>
                                  <div className="mt-1 flex items-center gap-1.5 text-[10px] text-zinc-500 dark:text-zinc-400">
                                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-medium dark:bg-zinc-800">
                                      Chunk 4
                                    </span>
                                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-medium dark:bg-zinc-800">
                                      p. 4
                                    </span>
                                    <MatchScoreBadge score={0.92} />
                                  </div>
                                </div>
                              </div>
                              <div className="mt-2 flex items-center justify-between border-t border-zinc-100 pt-2 text-[11px] font-medium text-accent-600 dark:border-zinc-800 dark:text-accent-400">
                                <span>View in sources</span>
                                <RiArrowRightLine className="size-3.5" />
                              </div>
                            </div>
                          </div>

                          {state.sources && (
                            <div className="ob-fade-in">
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <SourcesTrigger
                                  count={TURN2_SOURCES.length}
                                  open={state.drawerOpen}
                                  panelId="stage-turn-2-sources"
                                  onToggle={noop}
                                />
                                <span className="h-3.5 w-px bg-zinc-200 dark:bg-zinc-800" />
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
