"use client";

import { Slider, cn } from "@repo/ui";
import {
  CHAT_EFFORTS,
  DEFAULT_EFFORT,
  getEffortOption,
  type ChatEffort,
} from "./constants";

export interface EffortSliderProps {
  value: ChatEffort;
  onChange: (value: ChatEffort) => void;
  disabled?: boolean;
  className?: string;
}

const MAX_INDEX = CHAT_EFFORTS.length - 1;

function effortForIndex(index: number): ChatEffort {
  return CHAT_EFFORTS[index] ?? DEFAULT_EFFORT;
}

export function EffortSlider({
  value,
  onChange,
  disabled = false,
  className,
}: EffortSliderProps) {
  const currentIndex = CHAT_EFFORTS.indexOf(value);
  const isBalanced = value === "balanced";
  const selectedOption = getEffortOption(value);

  const commitEffort = (next: ChatEffort) => {
    if (disabled || next === value) return;
    onChange(next);
  };

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div
        className={cn(
          "relative h-8 w-full overflow-hidden rounded-[10px] bg-black/[0.045] ring-1 ring-inset ring-black/[0.06] dark:bg-white/[0.07] dark:ring-white/[0.09]",
          disabled && "opacity-50"
        )}
      >
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 inset-s-0 overflow-hidden rounded-[10px] transition-[width] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            isBalanced ? "w-[calc(50%+20px)]" : "w-10"
          )}
        >
          <div
            className={cn(
              "absolute inset-0 bg-black/[0.07] transition-opacity duration-[220ms] ease-out motion-reduce:transition-none dark:bg-white/[0.11]",
              isBalanced ? "opacity-0" : "opacity-100"
            )}
          />
          <div
            className={cn(
              "absolute inset-0 bg-linear-to-r rtl:bg-linear-to-l from-[#2B7CF6] via-[#52A3FE] to-[#CBE6FF] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] transition-opacity duration-[220ms] ease-out motion-reduce:transition-none dark:from-[#2563EB] dark:via-[#3B82F6] dark:to-[#93C5FD]",
              isBalanced ? "opacity-100" : "opacity-0"
            )}
          />
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          <span
            className={cn(
              "absolute inset-s-5 top-1/2 h-3 w-[1.5px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors duration-[220ms] ease-out motion-reduce:transition-none rtl:translate-x-1/2",
              isBalanced
                ? "bg-white/55"
                : "bg-neutral-400/55 dark:bg-neutral-500/55"
            )}
          />
          <span className="absolute inset-s-1/2 top-1/2 h-3 w-[1.5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-neutral-400/55 rtl:translate-x-1/2 dark:bg-neutral-500/55" />
          <span className="absolute inset-e-5 top-1/2 h-3 w-[1.5px] translate-x-1/2 -translate-y-1/2 rounded-full bg-neutral-400/35 rtl:-translate-x-1/2 dark:bg-neutral-500/35" />
        </div>

        <div className="absolute inset-y-0 inset-s-1 flex w-[calc(50%+12px)] items-center">
          <Slider
            min={0}
            max={MAX_INDEX}
            step={1}
            largeStep={1}
            value={currentIndex}
            disabled={disabled}
            hideIndicator
            controlClassName="flex h-8 w-full min-w-0 touch-none select-none items-center data-disabled:pointer-events-none"
            trackClassName={cn(
              "relative h-8 w-full grow select-none",
              disabled ? "cursor-not-allowed" : "cursor-pointer"
            )}
            thumbClassName={cn(
              "relative block h-6 w-8 shrink-0 select-none rounded-[6px] border border-black/[0.08] bg-white not-dark:bg-clip-padding shadow-[0_1px_2px_rgba(0,0,0,0.08),0_2px_6px_-1px_rgba(0,0,0,0.1)] outline-none has-focus-visible:outline-hidden transition-[inset-inline-start,scale,box-shadow] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-1 data-dragging:cursor-grabbing data-dragging:scale-[1.06] data-dragging:shadow-[0_3px_10px_-1px_rgba(0,0,0,0.16),0_1px_3px_rgba(0,0,0,0.08)] data-disabled:cursor-not-allowed data-disabled:shadow-none motion-reduce:transition-none motion-reduce:data-dragging:scale-100 dark:border-black/20 dark:bg-neutral-100 dark:shadow-[0_1px_3px_rgba(0,0,0,0.38)]",
              !disabled &&
                "cursor-grab hover:shadow-[0_2px_4px_rgba(0,0,0,0.1),0_4px_8px_-2px_rgba(0,0,0,0.12)]"
            )}
            getAriaLabel={() => "Effort"}
            getAriaValueText={(_, numericValue) => {
              const option = getEffortOption(effortForIndex(numericValue));
              return `${option.label}. ${option.hint}`;
            }}
            onValueChange={(nextValue) => {
              if (disabled) return;
              const raw = Array.isArray(nextValue) ? nextValue[0] : nextValue;
              if (typeof raw !== "number") return;
              commitEffort(effortForIndex(raw));
            }}
          />
        </div>

        <div
          aria-hidden="true"
          className="absolute inset-y-0 inset-e-0 w-[calc(50%-20px)] cursor-not-allowed"
        />
      </div>

      <div className="grid grid-cols-3 items-start gap-1">
        {CHAT_EFFORTS.map((effort, index) => {
          const selected = effort === value;
          return (
            <button
              key={effort}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              onClick={() => commitEffort(effort)}
              className={cn(
                "min-h-6 min-w-11 cursor-pointer rounded-md px-1.5 py-1 text-[11.5px] leading-tight transition-colors duration-150 ease-out focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none",
                index === 0
                  ? "-ms-1.5 justify-self-start text-start"
                  : "justify-self-center text-center",
                selected
                  ? "font-medium text-neutral-900 dark:text-neutral-100"
                  : "text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
              )}
            >
              {getEffortOption(effort).label}
            </button>
          );
        })}

        <div
          aria-disabled="true"
          className="-me-1.5 flex min-w-0 flex-col items-end justify-self-end px-1.5 py-1 text-end"
        >
          <span className="text-[11.5px] leading-tight font-medium text-neutral-600 dark:text-neutral-300">
            Deep
          </span>
          <span className="mt-0.5 text-[10.5px] leading-tight whitespace-nowrap text-neutral-500 dark:text-neutral-400">
            Coming soon
          </span>
        </div>
      </div>

      <p className="text-[11.5px] leading-snug text-pretty text-neutral-500 dark:text-neutral-400">
        {selectedOption.hint}
      </p>
    </div>
  );
}
