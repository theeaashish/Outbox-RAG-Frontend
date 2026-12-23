"use client";

import { memo, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon, File01Icon } from "@hugeicons/core-free-icons";
import { Popover, PopoverContent, PopoverTrigger, cx } from "@repo/ui";
import type { ChatSource } from "@/features/chat";
import { MatchScoreBadge } from "./sources-drawer";

export interface CitationPillProps {
  citation: number;
  source?: ChatSource;
  onSelectSource?: (citation: number) => void;
}

export const CitationPill = memo(function CitationPill({
  citation,
  source,
  onSelectSource,
}: CitationPillProps) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        openOnHover
        delay={120}
        closeDelay={150}
        className={cx(
          "inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-[5px] text-[10.5px] font-medium tabular-nums leading-none align-[0.06em] select-none transition-colors cursor-pointer",
          "bg-accent-500/[0.1] text-accent-700 hover:bg-accent-500/[0.18] active:scale-95",
          "dark:bg-accent-400/[0.16] dark:text-accent-300 dark:hover:bg-accent-400/[0.24]",
          "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-500"
        )}
        aria-label={`Citation ${citation}${source ? `: ${source.document_name}` : ""}`}
      >
        {citation}
      </PopoverTrigger>

      <PopoverContent
        side="top"
        align="center"
        sideOffset={6}
        className="w-72 rounded-xl border border-black/[0.08] bg-white p-3 text-xs shadow-[0_6px_24px_-6px_rgba(0,0,0,0.12)] ring-0 dark:border-white/[0.08] dark:bg-[#1a1a1a] dark:text-neutral-200 dark:shadow-[0_8px_28px_-6px_rgba(0,0,0,0.55)]"
      >
        {source ? (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-5.5 shrink-0 items-center justify-center rounded-md bg-black/[0.045] text-neutral-600 dark:bg-white/[0.07] dark:text-neutral-300">
                <HugeiconsIcon
                  icon={File01Icon}
                  size={13}
                  strokeWidth={1.65}
                  aria-hidden
                />
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className="truncate text-xs font-medium text-neutral-900 dark:text-neutral-100"
                  title={source.document_name}
                >
                  {source.document_name}
                </p>
                <div className="mt-1 flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                  <span className="tabular-nums">
                    {source.page_start != null
                      ? source.page_end != null &&
                        source.page_end !== source.page_start
                        ? `p. ${source.page_start}–${source.page_end}`
                        : `p. ${source.page_start}`
                      : `Chunk ${source.chunk_index + 1}`}
                  </span>
                  <MatchScoreBadge score={source.score} />
                </div>
              </div>
            </div>

            {onSelectSource ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onSelectSource(citation);
                }}
                className="flex w-full cursor-pointer items-center justify-between border-t border-black/[0.06] pt-2 text-[11.5px] font-medium text-neutral-500 transition-colors hover:text-neutral-950 dark:border-white/[0.07] dark:text-neutral-400 dark:hover:text-neutral-100"
              >
                <span>View in sources</span>
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={13}
                  strokeWidth={1.7}
                  aria-hidden
                />
              </button>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <p className="font-medium text-neutral-800 dark:text-neutral-200">
              Citation {citation}
            </p>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Source details not available for this session.
            </p>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
});
