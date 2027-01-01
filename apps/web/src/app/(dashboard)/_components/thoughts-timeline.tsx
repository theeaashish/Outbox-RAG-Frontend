"use client";

import { useEffect, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  ArrowDown01Icon,
  BulbIcon,
  CompassIcon,
  File01Icon,
  RefreshIcon,
  Search01Icon,
  SlidersHorizontalIcon,
  StopCircleIcon,
  Tick01Icon,
} from "@hugeicons/core-free-icons";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
  cx,
} from "@repo/ui";
import {
  getActiveThoughtsStep,
  type ChatFailure,
  type ThoughtsSearchItem,
  type ThoughtsStep,
  type ThoughtsSummaryItem,
  type ThoughtsTimeline as ThoughtsTimelineData,
} from "@/features/chat";

const DEFAULT_ERROR_LABEL = "Couldn’t finish generating a response.";
const STRONG_EASE_CLASS = "ease-[cubic-bezier(0.23,1,0.32,1)]";

export function getThoughtsStepLabel(
  step: Pick<ThoughtsStep, "name" | "passIndex">
): string {
  switch (step.name) {
    case "planning":
      return "Planning the search";
    case "retrieving":
      return step.passIndex > 0 ? "Follow-up search" : "Searching sources";
    case "refining":
      return "Checking the results";
    case "synthesizing":
      return "Writing the answer";
  }
}

export function getThoughtsHeaderLabel(
  timeline: ThoughtsTimelineData,
  failure?: ChatFailure
): string {
  if (timeline.status === "completed") return "Thoughts";
  if (timeline.status === "stopped") return "Stopped";
  if (timeline.status === "error") {
    return failure?.message || DEFAULT_ERROR_LABEL;
  }

  const activeStep = getActiveThoughtsStep(timeline);
  return activeStep ? getThoughtsStepLabel(activeStep) : "Working…";
}

export function getThoughtsLiveAnnouncement(
  timeline: ThoughtsTimelineData,
  failure?: ChatFailure
): string {
  if (timeline.status === "running") {
    const activeStep = getActiveThoughtsStep(timeline);
    return activeStep ? getThoughtsStepLabel(activeStep) : "Working";
  }
  if (timeline.status === "completed") return "Thoughts complete";
  if (timeline.status === "stopped") return "Response stopped";
  return failure?.message || DEFAULT_ERROR_LABEL;
}

export function getSearchActivityLabel(status: ThoughtsSearchItem["status"]) {
  switch (status) {
    case "running":
      return "Searching sources";
    case "ok":
      return "Searched sources";
    case "error":
      return "Search unavailable";
    case "stopped":
      return "Search stopped";
  }
}

export function getSearchOutcomeLabel(item: ThoughtsSearchItem): string {
  if (item.status === "running") return "Searching…";
  if (item.status === "error") return "Search unavailable";
  if (item.status === "stopped") return "Stopped";
  const matches = item.matches ?? 0;
  if (matches === 0) return "No matches";
  return matches === 1 ? "1 match" : `${matches} matches`;
}

function getStepIcon(
  step: Pick<ThoughtsStep, "name" | "passIndex" | "status">
) {
  if (step.status === "error") return AlertCircleIcon;
  if (step.status === "stopped") return StopCircleIcon;
  switch (step.name) {
    case "planning":
      return CompassIcon;
    case "retrieving":
      return step.passIndex > 0 ? RefreshIcon : Search01Icon;
    case "refining":
      return SlidersHorizontalIcon;
    case "synthesizing":
      return File01Icon;
  }
}

function ThoughtStepIcon({
  step,
  active,
}: {
  step: Pick<ThoughtsStep, "name" | "passIndex" | "status">;
  active: boolean;
}) {
  const icon = getStepIcon(step);
  const isError = step.status === "error";

  return (
    <HugeiconsIcon
      icon={icon}
      size={14}
      strokeWidth={1.75}
      className={cx(
        "shrink-0 transition-colors duration-150",
        isError
          ? "text-red-700 dark:text-red-400"
          : active
            ? "text-neutral-700 dark:text-neutral-200"
            : "text-neutral-400 dark:text-neutral-500"
      )}
      aria-hidden
    />
  );
}

export interface ThoughtsTimelineProps {
  timeline: ThoughtsTimelineData;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  failure?: ChatFailure;
  className?: string;
}

export function ThoughtsTimeline({
  timeline,
  open,
  onOpenChange,
  failure,
  className,
}: ThoughtsTimelineProps) {
  const hasDetails = timeline.steps.length > 0;
  const headerLabel = getThoughtsHeaderLabel(timeline, failure);
  const announcement = getThoughtsLiveAnnouncement(timeline, failure);
  const isRunning = timeline.status === "running";
  const isError = timeline.status === "error";
  const isStopped = timeline.status === "stopped";

  const listRef = useRef<HTMLDivElement>(null);
  const stepsRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = listRef.current;
    const steps = stepsRef.current;
    if (!list || !steps || !isRunning || !open) return;

    // Compare with the previous bottom. An existing step can grow before
    // the browser delivers the scroll event from the last update.
    let previousBottom = 0;
    const observer = new ResizeObserver(() => {
      const wasAtBottom = list.scrollTop >= previousBottom - 1;
      const bottom = list.scrollHeight - list.clientHeight;
      if (wasAtBottom) list.scrollTop = bottom;
      previousBottom = bottom;
    });
    observer.observe(steps);
    observer.observe(list);
    return () => observer.disconnect();
  }, [hasDetails, isRunning, open]);

  const headerIcon = isError ? (
    <HugeiconsIcon
      icon={AlertCircleIcon}
      size={14}
      strokeWidth={1.75}
      className="shrink-0 text-red-700 dark:text-red-400"
      aria-hidden
    />
  ) : isStopped ? (
    <HugeiconsIcon
      icon={StopCircleIcon}
      size={14}
      strokeWidth={1.75}
      className="shrink-0 text-neutral-500 dark:text-neutral-400"
      aria-hidden
    />
  ) : (
    <HugeiconsIcon
      icon={BulbIcon}
      size={14}
      strokeWidth={1.75}
      className={cx(
        "shrink-0 transition-colors duration-200",
        isRunning
          ? "text-neutral-700 dark:text-neutral-200"
          : "text-neutral-500 dark:text-neutral-400"
      )}
      aria-hidden
    />
  );

  const headerTextClass = cx(
    "min-w-0 wrap-anywhere",
    isError
      ? "text-red-700 dark:text-red-400"
      : isRunning
        ? "thought-shimmer"
        : undefined
  );

  if (!hasDetails) {
    return (
      <div className={cx("w-full text-start", className)}>
        <span className="sr-only" role="status" aria-live="polite">
          {announcement}
        </span>
        <div
          className={cx(
            "inline-flex min-h-7 max-w-full items-center gap-2 py-1 text-[13px] font-medium",
            isError
              ? "text-red-700 dark:text-red-400"
              : "text-neutral-600 dark:text-neutral-400"
          )}
        >
          {headerIcon}
          <span className={headerTextClass}>{headerLabel}</span>
        </div>
      </div>
    );
  }

  return (
    <Collapsible
      open={open}
      onOpenChange={(nextOpen) => onOpenChange(nextOpen)}
      className={cx("w-full text-start", className)}
    >
      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>

      <CollapsibleTrigger
        type="button"
        className="inline-flex min-h-7 max-w-full cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 -ms-1.5 text-start text-[13px] font-medium text-neutral-600 transition-[background-color,color,transform] duration-150 ease-out hover:bg-black/4 hover:text-neutral-900 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 dark:text-neutral-400 dark:hover:bg-white/6 dark:hover:text-neutral-100"
      >
        {headerIcon}
        <span className={headerTextClass}>{headerLabel}</span>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={14}
          strokeWidth={1.85}
          className={cx(
            "shrink-0 text-neutral-400 transition-transform duration-200 motion-reduce:transition-none dark:text-neutral-500",
            STRONG_EASE_CLASS,
            open && "rotate-180"
          )}
          aria-hidden
        />
      </CollapsibleTrigger>

      <CollapsiblePanel
        className={cx(
          "transition-[height,opacity] duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
          STRONG_EASE_CLASS
        )}
      >
        <div
          ref={listRef}
          className="thought-scroll max-h-56 overflow-y-auto overscroll-contain pe-2 sm:max-h-64"
        >
          <ol
            ref={stepsRef}
            aria-label="Activity steps"
            className="overflow-clip pt-1.5 ps-0.5 pb-1"
          >
            {timeline.steps.map((step, index) => {
              const isLast = index === timeline.steps.length - 1;
              const isActiveStep = isRunning && step.status === "running";

              return (
                <li
                  key={step.id}
                  className={cx(
                    "relative flex gap-2.5",
                    isRunning && "thought-step-enter"
                  )}
                >
                  <div className="flex w-4 shrink-0 flex-col items-center">
                    <span className="mt-[3px] flex items-center justify-center">
                      <ThoughtStepIcon step={step} active={isActiveStep} />
                    </span>
                    {!isLast ? (
                      <span
                        aria-hidden="true"
                        className="my-1 w-px flex-1 bg-black/10 dark:bg-white/12"
                      />
                    ) : null}
                  </div>

                  <div
                    className={cx(
                      "min-w-0 flex-1",
                      isLast ? "pb-0.5" : "pb-3.5"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2 text-[13px] leading-5 font-medium">
                      <span
                        dir="auto"
                        className={cx(
                          "min-w-0 wrap-anywhere",
                          isActiveStep
                            ? "thought-shimmer"
                            : step.status === "error"
                              ? "text-red-700 dark:text-red-400"
                              : "text-neutral-700 dark:text-neutral-300"
                        )}
                      >
                        {getThoughtsStepLabel(step)}
                      </span>
                      {step.status === "stopped" && step.items.length === 0 ? (
                        <span className="shrink-0 text-[12px] font-normal text-neutral-500 dark:text-neutral-400">
                          Stopped
                        </span>
                      ) : null}
                    </div>

                    {step.items.length > 0 ? (
                      <div className="mt-1.5 flex min-w-0 flex-col gap-1.5">
                        {step.items.map((item) =>
                          item.kind === "summary" ? (
                            <ThoughtSummary
                              key={item.id}
                              item={item}
                              animate={isRunning}
                            />
                          ) : (
                            <SearchActivity
                              key={item.id}
                              item={item}
                              animate={isRunning}
                            />
                          )
                        )}
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </CollapsiblePanel>
    </Collapsible>
  );
}

export function ThoughtSummary({
  item,
  animate = false,
}: {
  item: ThoughtsSummaryItem;
  animate?: boolean;
}) {
  const trimmed = item.text.trim();
  if (!trimmed) return null;

  const display =
    item.truncated && !trimmed.endsWith("…") ? `${trimmed}…` : trimmed;

  return (
    <p
      dir="auto"
      className={cx(
        "min-w-0 text-[12.5px] leading-[1.55] wrap-anywhere text-neutral-600 dark:text-neutral-400",
        animate && "thought-step-enter"
      )}
    >
      {display}
    </p>
  );
}

export function SearchActivity({
  item,
  animate = false,
}: {
  item: ThoughtsSearchItem;
  animate?: boolean;
}) {
  const isError = item.status === "error";
  const isOk = item.status === "ok";
  const isRunning = item.status === "running";
  const outcomeLabel = getSearchOutcomeLabel(item);
  const label = getSearchActivityLabel(item.status);

  const icon = isError ? (
    <HugeiconsIcon
      icon={AlertCircleIcon}
      size={13.5}
      strokeWidth={1.75}
      className="mt-[2.5px] shrink-0 text-red-700 dark:text-red-400"
      aria-hidden
    />
  ) : isOk ? (
    <HugeiconsIcon
      icon={Tick01Icon}
      size={13.5}
      strokeWidth={2}
      className="mt-[2.5px] shrink-0 text-neutral-400 dark:text-neutral-500"
      aria-hidden
    />
  ) : isRunning ? (
    <span
      aria-hidden="true"
      className="mt-[3.5px] size-3 shrink-0 rounded-full border-[1.5px] border-black/15 border-t-neutral-600 motion-safe:animate-spin dark:border-white/15 dark:border-t-neutral-300"
    />
  ) : (
    <HugeiconsIcon
      icon={StopCircleIcon}
      size={13.5}
      strokeWidth={1.75}
      className="mt-[2.5px] shrink-0 text-neutral-400 dark:text-neutral-500"
      aria-hidden
    />
  );

  return (
    <div
      className={cx(
        "flex min-w-0 items-start gap-2 text-[12.5px] leading-[1.45]",
        animate && "thought-step-enter"
      )}
    >
      {icon}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span
            dir="auto"
            className={cx(
              "min-w-0 wrap-anywhere font-normal",
              isError
                ? "text-red-700 dark:text-red-400"
                : "text-neutral-700 dark:text-neutral-300"
            )}
          >
            {item.query ? item.query : label}
          </span>
          <span
            className={cx(
              "shrink-0 text-[11.5px] tabular-nums",
              isError
                ? "text-red-700 dark:text-red-400"
                : isRunning
                  ? "thought-shimmer"
                  : "text-neutral-500 dark:text-neutral-400"
            )}
          >
            {outcomeLabel}
          </span>
        </div>

        {isOk && item.documents.length > 0 ? (
          <p
            dir="auto"
            className="min-w-0 text-[11.5px] leading-snug wrap-anywhere text-neutral-500 dark:text-neutral-400"
          >
            {item.documents.join(", ")}
          </p>
        ) : null}
      </div>
    </div>
  );
}
