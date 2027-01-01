"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { AlertCircleIcon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { cn } from "@repo/ui";

export interface EffortUnavailableNoticeProps {
  message: string;
  onSwitchToFast: () => void;
  onDismiss?: () => void;
  className?: string;
}

export function EffortUnavailableNotice({
  message,
  onSwitchToFast,
  onDismiss,
  className,
}: EffortUnavailableNoticeProps) {
  return (
    <div className={cn("w-full @container", className)}>
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto mb-2 flex flex-row items-center justify-between gap-x-3 gap-y-2 rounded-xl border border-black/[0.08] bg-white px-3 py-2 text-[12.5px] text-neutral-700 @max-[440px]:flex-col @max-[440px]:items-stretch dark:border-white/[0.1] dark:bg-[#1f1f1f] dark:text-neutral-200"
      >
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <HugeiconsIcon
            icon={AlertCircleIcon}
            size={15}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0 text-neutral-600 dark:text-neutral-300"
            aria-hidden
          />
          <span className="min-w-0 text-start leading-snug text-pretty">
            {message}
          </span>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-1.5 @max-[440px]:self-end">
          <button
            type="button"
            onClick={onSwitchToFast}
            className="min-h-6 cursor-pointer rounded-lg bg-black/[0.06] px-2.5 py-1 text-xs font-medium text-neutral-900 transition-[background-color,transform] duration-150 ease-out hover:bg-black/[0.1] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100 dark:bg-white/[0.1] dark:text-neutral-100 dark:hover:bg-white/[0.16]"
          >
            Switch to Fast
          </button>

          {onDismiss ? (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notice"
              className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-neutral-500 transition-[background-color,color,transform] duration-150 ease-out hover:bg-black/[0.05] hover:text-neutral-900 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100 dark:text-neutral-400 dark:hover:bg-white/[0.08] dark:hover:text-neutral-100"
            >
              <HugeiconsIcon
                icon={Cancel01Icon}
                size={13}
                strokeWidth={1.85}
                aria-hidden
              />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
