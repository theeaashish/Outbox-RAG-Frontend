"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowUpRight01Icon,
  Cancel01Icon,
  Folder01Icon,
} from "@hugeicons/core-free-icons";
import {
  Button,
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  cx,
  useMediaQuery,
  usePanelRef,
} from "@repo/ui";
import { DocumentUploadDropzone } from "@/components/documents";
import { useKnowledgeBaseDocuments } from "@/features/documents";
import { filePanelLayout } from "../_lib/file-panel";
import { projectPath } from "@/app/(dashboard)/_lib/project-path";
import { DashboardHeader } from "./dashboard-header";
import { RoundedSidebarIcon } from "./sidebar/rounded-sidebar-icon";
import { DocumentList } from "./projects/documents";
import {
  DocumentListSkeleton,
  Retry,
  SectionTitle,
} from "./projects/library-tools";
import type { ChatWelcomeProject } from "./chat-welcome";

const DEFAULT_PANEL_WIDTH = 340;
const MIN_PANEL_WIDTH = 260;
const MAX_PANEL_WIDTH = 560;
const OPEN_DURATION_MS = 420;
const CLOSE_DURATION_MS = 300;

type PanelPhase = "idle" | "opening" | "closing";

export function ChatFrame({
  project,
  title,
  actions,
  children,
}: {
  project?: ChatWelcomeProject;
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [phase, setPhase] = useState<PanelPhase>("idle");
  const [uploading, setUploading] = useState(false);
  const [slidingWidth, setSlidingWidth] = useState(DEFAULT_PANEL_WIDTH);

  const isDesktop = useMediaQuery("(min-width: 768px)");
  const prefersReducedMotion = useMediaQuery(
    "(prefers-reduced-motion: reduce)"
  );

  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const resizablePanelRef = usePanelRef();
  const lastWidthRef = useRef(DEFAULT_PANEL_WIDTH);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);
  const phaseRef = useRef<PanelPhase>("idle");
  phaseRef.current = phase;

  const knowledgeBaseId = project?.knowledgeBaseId;
  const visible = Boolean(open && knowledgeBaseId);
  const panelMounted = Boolean(mounted && knowledgeBaseId);

  const { docked, canResize, collapsible } = filePanelLayout({
    visible,
    isDesktop,
    uploading,
  });

  useLayoutEffect(() => {
    if (docked) {
      resizablePanelRef.current?.resize(lastWidthRef.current);
    } else {
      resizablePanelRef.current?.collapse();
    }
  }, [docked, resizablePanelRef]);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearTimer();
  }, [clearTimer]);

  const setNextPhase = useCallback((next: PanelPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const handlePanelResize = useCallback(
    (panelSize: { inPixels: number }) => {
      if (!docked) return;
      const px = Math.round(panelSize.inPixels);
      if (px >= MIN_PANEL_WIDTH) {
        lastWidthRef.current = Math.min(px, MAX_PANEL_WIDTH);
      } else if (px === 0 && canResize && phaseRef.current === "idle") {
        // Sync state if user drags the resize handle past minSize to collapse.
        setOpen(false);
        setMounted(false);
      }
    },
    [docked, canResize]
  );

  function toggle() {
    if (uploading || !knowledgeBaseId) return;
    clearTimer();

    const nextOpen = !visible;
    setSlidingWidth(lastWidthRef.current);

    if (nextOpen) {
      setMounted(true);

      if (prefersReducedMotion) {
        setOpen(true);
        setNextPhase("idle");
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null;
          panel.current?.focus({ preventScroll: true });
        });
        return;
      }

      setNextPhase("opening");
      // Double RAF ensures the browser paints flex-grow: 0 and data-panel-phase="opening"
      // before transitioning to the target width so it never snaps open.
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null;
          setOpen(true);
          panel.current?.focus({ preventScroll: true });
        });
      });
      timerRef.current = setTimeout(() => {
        setNextPhase("idle");
        timerRef.current = null;
      }, OPEN_DURATION_MS + 60);
      return;
    }

    if (prefersReducedMotion) {
      setOpen(false);
      setMounted(false);
      setNextPhase("idle");
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        trigger.current?.focus({ preventScroll: true });
      });
      return;
    }

    setOpen(false);
    setNextPhase("closing");
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      trigger.current?.focus({ preventScroll: true });
    });
    timerRef.current = setTimeout(() => {
      setMounted(false);
      setNextPhase("idle");
      timerRef.current = null;
    }, CLOSE_DURATION_MS + 40);
  }

  const mainColumn = (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <DashboardHeader
        items={[
          {
            label: project?.name ?? "Workspace",
            href: project ? projectPath(project.id) : undefined,
            icon: (
              <HugeiconsIcon
                icon={Folder01Icon}
                size={14}
                strokeWidth={1.65}
                className="text-neutral-500 dark:text-neutral-400"
                aria-hidden
              />
            ),
          },
          { label: title, current: true },
        ]}
        actions={
          <>
            {knowledgeBaseId && (
              <button
                type="button"
                ref={trigger}
                disabled={uploading}
                onClick={toggle}
                aria-expanded={visible}
                aria-label="Project files"
                title="Project files"
                className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[8px] px-2 text-[12.5px] font-medium text-neutral-600 transition-colors hover:bg-black/[0.05] hover:text-neutral-950 aria-expanded:bg-black/[0.065] aria-expanded:text-neutral-950 disabled:pointer-events-none disabled:opacity-45 dark:text-neutral-400 dark:hover:bg-white/[0.07] dark:hover:text-neutral-100 dark:aria-expanded:bg-white/[0.09] dark:aria-expanded:text-neutral-100"
              >
                <RoundedSidebarIcon
                  side="right"
                  className="size-[16px] shrink-0"
                />
                <span className="max-sm:hidden">Files</span>
              </button>
            )}
            {actions}
          </>
        }
      />
      {children}
    </div>
  );

  const filesAside =
    panelMounted && project && knowledgeBaseId ? (
      <aside
        tabIndex={-1}
        ref={panel}
        aria-label="Project files"
        onKeyDown={(event) => {
          if (event.key === "Escape") toggle();
        }}
        style={
          isDesktop && phase !== "idle" ? { minWidth: slidingWidth } : undefined
        }
        className={cx(
          "scrollbar-thin flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-4 pb-6 outline-none",
          "motion-safe:transition-[opacity,transform]",
          visible
            ? "translate-x-0 opacity-100 motion-safe:delay-[60ms] motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)]"
            : "pointer-events-none translate-x-4 opacity-0 motion-safe:duration-[200ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)]"
        )}
      >
        <div className="flex min-h-11 shrink-0 items-center justify-between gap-2">
          <SectionTitle>Project files</SectionTitle>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggle}
            disabled={uploading}
            aria-label="Close project files"
            className="size-7 rounded-lg text-neutral-500 hover:bg-black/[0.05] hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.07] dark:hover:text-neutral-100"
          >
            <HugeiconsIcon
              icon={Cancel01Icon}
              size={15}
              strokeWidth={1.7}
              aria-hidden
            />
          </Button>
        </div>
        <Link
          href={projectPath(project.id)}
          className="mb-4 inline-flex max-w-full shrink-0 items-center gap-1 self-start text-xs font-medium text-neutral-500 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
        >
          <span className="truncate">{project.name}</span>
          <HugeiconsIcon
            icon={ArrowUpRight01Icon}
            size={13}
            strokeWidth={1.7}
            className="shrink-0"
            aria-hidden
          />
        </Link>
        <FilePanel
          onUploadingChange={setUploading}
          key={project.id}
          knowledgeBaseId={knowledgeBaseId}
        />
      </aside>
    ) : null;

  return (
    <div className="@container/chat relative flex min-h-0 flex-1 overflow-hidden">
      <ResizablePanelGroup
        id="chat-workspace-panels"
        orientation="horizontal"
        className="min-h-0 flex-1"
      >
        <ResizablePanel
          id="chat-main-panel"
          minSize="35%"
          data-panel-phase={phase}
          style={{ overflow: "hidden" }}
          className="flex min-h-0 min-w-0 flex-col"
        >
          {mainColumn}
        </ResizablePanel>
        <ResizableHandle
          withHandle
          disabled={!canResize}
          aria-label="Resize project files panel"
          aria-hidden={!docked}
          className={cx(
            "motion-safe:transition-opacity",
            docked
              ? "bg-black/[0.07] opacity-100 motion-safe:duration-300 motion-safe:ease-out dark:bg-white/[0.07]"
              : "pointer-events-none w-0 overflow-hidden bg-transparent opacity-0 motion-safe:duration-200 motion-safe:ease-in"
          )}
        />
        <ResizablePanel
          id="project-files-panel"
          panelRef={resizablePanelRef}
          collapsible={collapsible}
          collapsedSize={0}
          defaultSize={0}
          minSize={MIN_PANEL_WIDTH}
          maxSize={MAX_PANEL_WIDTH}
          groupResizeBehavior="preserve-pixel-size"
          onResize={handlePanelResize}
          data-panel-phase={phase}
          style={{ overflow: "hidden" }}
          className="flex min-h-0 min-w-0 flex-col overflow-hidden bg-white dark:bg-[#141414]"
        >
          {panelMounted && (
            <div className="fixed inset-0 z-40 flex justify-end md:contents">
              <button
                type="button"
                aria-label="Close project files"
                tabIndex={-1}
                onClick={toggle}
                disabled={uploading}
                className={cx(
                  "absolute inset-0 bg-black/25 backdrop-blur-[1px] md:hidden dark:bg-black/50",
                  "motion-safe:transition-opacity",
                  visible
                    ? "opacity-100 motion-safe:duration-[320ms] motion-safe:ease-out"
                    : "pointer-events-none opacity-0 motion-safe:duration-[240ms] motion-safe:ease-in"
                )}
              />
              <div
                className={cx(
                  "relative z-10 flex h-full w-full max-w-md flex-col border-s border-black/[0.07] bg-white shadow-xl dark:border-white/[0.07] dark:bg-[#141414] md:contents",
                  "motion-safe:transition-transform",
                  visible
                    ? "translate-x-0 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)]"
                    : "translate-x-full motion-safe:duration-[300ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)]"
                )}
              >
                {filesAside}
              </div>
            </div>
          )}
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}

function FilePanel({
  knowledgeBaseId,
  onUploadingChange,
}: {
  knowledgeBaseId: string;
  onUploadingChange: (active: boolean) => void;
}) {
  const { data, isLoading, isError, refetch } =
    useKnowledgeBaseDocuments(knowledgeBaseId);
  return (
    <>
      <DocumentUploadDropzone
        knowledgeBaseId={knowledgeBaseId}
        onUploadingChange={onUploadingChange}
        className="mb-5"
      />
      {isLoading && <DocumentListSkeleton count={4} grid={false} />}
      {isError && (
        <Retry onClick={() => void refetch()}>Couldn’t load PDFs.</Retry>
      )}
      {data &&
        (data.results.length > 0 ? (
          <DocumentList
            files={data.results.map((document) => ({ document }))}
          />
        ) : (
          <p className="py-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
            No PDFs in this project yet. Upload one above to cite it in chat.
          </p>
        ))}
    </>
  );
}
