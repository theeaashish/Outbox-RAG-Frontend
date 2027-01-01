"use client";

import { useEffect, useId } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon, File01Icon } from "@hugeicons/core-free-icons";
import { cx } from "@repo/ui";
import type { ChatSource } from "@/features/chat";

interface SourcesDrawerProps {
  messageId: string;
  sources: ChatSource[];
  className?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  highlightedCitation?: number | null;
}

export function SourcesDrawer({
  messageId,
  sources,
  className,
  open,
  onOpenChange,
  highlightedCitation,
}: SourcesDrawerProps) {
  const panelId = useId();
  const citedSources = sources.filter((s) => Boolean(s.is_cited));
  if (citedSources.length === 0) return null;

  return (
    <div className={cx("mt-2 flex flex-col items-start text-xs", className)}>
      <SourcesTrigger
        count={citedSources.length}
        open={open}
        panelId={panelId}
        onToggle={() => onOpenChange(!open)}
      />
      <SourcesPanel
        messageId={messageId}
        panelId={panelId}
        sources={citedSources}
        open={open}
        highlightedCitation={highlightedCitation}
        scrollToHighlight
      />
    </div>
  );
}

export function SourcesTrigger({
  count,
  open,
  panelId,
  onToggle,
}: {
  count: number;
  open: boolean;
  panelId: string;
  onToggle: () => void;
}) {
  if (count === 0) return null;
  const label = count === 1 ? "1 source" : `${count} sources`;

  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={panelId}
      onClick={onToggle}
      className="group inline-flex h-6.5 cursor-pointer items-center gap-1.5 rounded-full bg-black/[0.04] px-2.5 text-[11.5px] font-medium text-neutral-600 transition-colors hover:bg-black/[0.07] hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400/60 dark:bg-white/[0.06] dark:text-neutral-400 dark:hover:bg-white/[0.1] dark:hover:text-neutral-100"
    >
      <HugeiconsIcon
        icon={File01Icon}
        size={13}
        strokeWidth={1.65}
        className="text-neutral-400 transition-colors group-hover:text-neutral-600 dark:text-neutral-500 dark:group-hover:text-neutral-300"
        aria-hidden
      />
      <span className="tabular-nums">{label}</span>
      <HugeiconsIcon
        icon={ArrowDown01Icon}
        size={13}
        strokeWidth={1.75}
        className={cx(
          "text-neutral-400 transition-transform duration-200 ease-out group-hover:text-neutral-600 dark:text-neutral-500 dark:group-hover:text-neutral-300",
          open && "rotate-180"
        )}
        aria-hidden
      />
    </button>
  );
}

export function SourcesPanel({
  messageId,
  panelId,
  sources,
  open,
  highlightedCitation,
  scrollToHighlight = false,
}: {
  messageId: string;
  panelId: string;
  sources: ChatSource[];
  open: boolean;
  highlightedCitation?: number | null;
  scrollToHighlight?: boolean;
}) {
  useEffect(() => {
    if (!scrollToHighlight || !open || highlightedCitation == null) return;

    const raf = requestAnimationFrame(() => {
      document
        .getElementById(`source-item-${messageId}-${highlightedCitation}`)
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    return () => cancelAnimationFrame(raf);
  }, [highlightedCitation, messageId, open, scrollToHighlight]);

  if (sources.length === 0) return null;

  return (
    <div
      id={panelId}
      role="region"
      aria-label="Cited sources"
      aria-hidden={!open}
      inert={!open || undefined}
      className={cx(
        "grid w-full transition-[grid-template-rows,opacity] duration-200 ease-out",
        open
          ? "grid-rows-[1fr] opacity-100"
          : "pointer-events-none grid-rows-[0fr] opacity-0"
      )}
    >
      <div className="overflow-hidden">
        <ul className="mt-2 flex flex-col gap-1 rounded-[12px] bg-black/[0.03] p-1.5 dark:bg-white/[0.04]">
          {sources.map((source) => (
            <SourceRow
              key={`${source.citation}-${source.document_id ?? source.document_name}-${source.chunk_index}`}
              messageId={messageId}
              source={source}
              isHighlighted={source.citation === highlightedCitation}
            />
          ))}
        </ul>
      </div>
    </div>
  );
}

function SourceRow({
  messageId,
  source,
  isHighlighted = false,
}: {
  messageId: string;
  source: ChatSource;
  isHighlighted?: boolean;
}) {
  const targetId = `source-item-${messageId}-${source.citation}`;

  const pageText =
    source.page_start != null
      ? source.page_end != null && source.page_end !== source.page_start
        ? `p. ${source.page_start}–${source.page_end}`
        : `p. ${source.page_start}`
      : null;

  return (
    <li
      id={targetId}
      className={cx(
        "flex items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-xs transition-colors duration-200",
        isHighlighted
          ? "bg-accent-500/[0.1] dark:bg-accent-400/[0.15]"
          : "bg-white dark:bg-[#1a1a1a]"
      )}
    >
      <span
        className={cx(
          "inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full px-1.5 text-[10.5px] font-medium leading-none tabular-nums transition-colors",
          isHighlighted
            ? "bg-accent-600 text-white dark:bg-accent-500 dark:text-white"
            : "bg-black/[0.06] text-neutral-600 dark:bg-white/[0.09] dark:text-neutral-300"
        )}
      >
        {source.citation}
      </span>
      <span
        className="min-w-0 flex-1 truncate font-medium text-neutral-800 dark:text-neutral-200"
        title={source.document_name}
      >
        {source.document_name}
      </span>
      {pageText ? (
        <span className="shrink-0 text-[11px] font-normal tabular-nums text-neutral-500 dark:text-neutral-400">
          {pageText}
        </span>
      ) : (
        <span className="shrink-0 text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400">
          Chunk {source.chunk_index + 1}
        </span>
      )}
      <MatchScoreBadge score={source.score} />
    </li>
  );
}

export function MatchScoreBadge({
  score,
  className,
}: {
  score?: number | null;
  className?: string;
}) {
  const match = matchPercent(score);
  if (match === null) return null;

  return (
    <span
      className={cx(
        "shrink-0 rounded-full bg-black/[0.045] px-2 py-0.5 text-[11px] font-medium tabular-nums text-neutral-600 dark:bg-white/[0.08] dark:text-neutral-300",
        className
      )}
    >
      {match}%
    </span>
  );
}

/** Retrieval scores are similarities in the 0–1 range. */
export function matchPercent(score: number | null | undefined): number | null {
  if (typeof score !== "number" || !Number.isFinite(score)) return null;
  return Math.min(100, Math.max(0, Math.round(score * 100)));
}
