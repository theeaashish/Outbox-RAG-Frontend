"use client";

import { memo, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon, File01Icon } from "@hugeicons/core-free-icons";
import { Popover, PopoverContent, PopoverTrigger, cx } from "@repo/ui";
import type { ChatSource } from "@/features/chat";
import { matchPercent } from "./sources-drawer";

export interface CitationPillProps {
  citation: number;
  source?: ChatSource;
  onSelectSource?: (citation: number) => void;
}

function formatSourceLocation(source: ChatSource): string {
  if (source.page_start == null) {
    return `Chunk ${source.chunk_index + 1}`;
  }
  if (source.page_end != null && source.page_end !== source.page_start) {
    return `p. ${source.page_start}–${source.page_end}`;
  }
  return `p. ${source.page_start}`;
}

export const CitationPill = memo(function CitationPill({
  citation,
  source,
  onSelectSource,
}: CitationPillProps) {
  const [open, setOpen] = useState(false);
  const match = source ? matchPercent(source.score) : null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        openOnHover
        delay={120}
        closeDelay={150}
        className={cx(
          "relative inline-flex h-[17px] min-w-[17px] cursor-pointer select-none items-center justify-center rounded-full border border-transparent px-[4px] align-[0.14em] text-[10.5px] font-medium leading-none tabular-nums [-webkit-tap-highlight-color:transparent]",
          "before:absolute before:-inset-x-[1.5px] before:-inset-y-[3.5px] before:content-['']",
          "transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.94]",
          "bg-black/[0.06] text-neutral-600 hover:bg-accent-500/[0.14] hover:text-accent-700",
          "dark:bg-white/[0.09] dark:text-neutral-300 dark:hover:bg-accent-400/[0.2] dark:hover:text-accent-300",
          "data-[popup-open]:bg-accent-600 data-[popup-open]:text-white dark:data-[popup-open]:bg-accent-500 dark:data-[popup-open]:text-white",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500/60 focus-visible:ring-offset-1 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#141414]"
        )}
        aria-label={`Citation ${citation}${source ? `: ${source.document_name}` : ""}`}
      >
        {citation}
      </PopoverTrigger>

      <PopoverContent
        side="top"
        align="center"
        sideOffset={8}
        collisionPadding={12}
        className={cx(
          "w-[288px] max-w-[calc(100vw-2rem)] gap-0 rounded-2xl border border-transparent bg-white p-1.5 text-xs text-neutral-800 ring-0",
          "shadow-[0_0_0_1px_oklch(0_0_0/0.07),0_2px_6px_-2px_oklch(0_0_0/0.06),0_12px_28px_-8px_oklch(0_0_0/0.14)]",
          "dark:bg-[#1a1a1a] dark:text-neutral-200 dark:shadow-[0_0_0_1px_oklch(1_0_0/0.09),0_14px_32px_-8px_oklch(0_0_0/0.6)]"
        )}
      >
        {source ? (
          <div className="flex flex-col">
            <div className="flex items-start gap-2.5 px-2.5 py-2">
              <span className="mt-px flex size-7 shrink-0 items-center justify-center rounded-[10px] bg-black/[0.045] text-neutral-600 dark:bg-white/[0.07] dark:text-neutral-300">
                <HugeiconsIcon
                  icon={File01Icon}
                  size={14}
                  strokeWidth={1.65}
                  aria-hidden
                />
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className="line-clamp-2 break-words text-[12.5px] font-medium leading-[1.35] text-neutral-900 dark:text-neutral-100"
                  title={source.document_name}
                >
                  {source.document_name}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11.5px] leading-none tabular-nums text-neutral-500 dark:text-neutral-400">
                  <span className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-black/[0.06] px-1 text-[10px] font-medium leading-none text-neutral-600 dark:bg-white/[0.1] dark:text-neutral-300">
                    {citation}
                  </span>
                  <span>{formatSourceLocation(source)}</span>
                  {match !== null ? (
                    <>
                      <span
                        className="text-neutral-300 dark:text-neutral-600"
                        aria-hidden
                      >
                        ·
                      </span>
                      <span>{match}% match</span>
                    </>
                  ) : null}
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
                className={cx(
                  "mt-1 flex w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] py-2 ps-2.5 pe-2 text-start text-[12px] font-medium [-webkit-tap-highlight-color:transparent]",
                  "transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.99]",
                  "bg-black/[0.03] text-neutral-700 hover:bg-black/[0.06] hover:text-neutral-950",
                  "dark:bg-white/[0.045] dark:text-neutral-300 dark:hover:bg-white/[0.085] dark:hover:text-neutral-50",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500/50"
                )}
              >
                <span>View in sources</span>
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={13}
                  strokeWidth={1.7}
                  className="shrink-0 rtl:rotate-180"
                  aria-hidden
                />
              </button>
            ) : null}
          </div>
        ) : (
          <div className="flex items-start gap-2.5 px-2.5 py-2">
            <span className="mt-px inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-black/[0.06] px-1 text-[10.5px] font-medium leading-none tabular-nums text-neutral-600 dark:bg-white/[0.1] dark:text-neutral-300">
              {citation}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-medium leading-[1.35] text-neutral-900 dark:text-neutral-100">
                Source unavailable
              </p>
              <p className="mt-0.5 text-[11.5px] leading-[1.4] text-neutral-500 dark:text-neutral-400">
                Details aren&apos;t available for this session.
              </p>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
});
