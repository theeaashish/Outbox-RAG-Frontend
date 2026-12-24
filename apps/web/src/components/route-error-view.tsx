"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { AlertCircleIcon, RefreshIcon } from "@hugeicons/core-free-icons";
import { Button } from "@repo/ui";

interface RouteErrorViewProps {
  title: string;
  description: string;
  onRetry: () => void;
  retryLabel?: string;
  homeHref?: string;
  homeLabel?: string;
}

export function RouteErrorView({
  title,
  description,
  onRetry,
  retryLabel = "Try again",
  homeHref,
  homeLabel,
}: RouteErrorViewProps) {
  return (
    <div
      role="alert"
      className="flex min-h-64 flex-1 flex-col items-center justify-center px-6 py-16 text-center"
    >
      <div
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-black/[0.045] text-neutral-600 dark:bg-white/[0.07] dark:text-neutral-300"
      >
        <HugeiconsIcon
          icon={AlertCircleIcon}
          size={19}
          strokeWidth={1.65}
          aria-hidden
        />
      </div>

      <h1 className="mt-4 max-w-md text-[18px] font-medium tracking-[-0.02em] text-balance text-neutral-900 dark:text-neutral-100">
        {title}
      </h1>
      <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-pretty text-neutral-500 dark:text-neutral-400">
        {description}
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <Button
          type="button"
          size="lg"
          onClick={onRetry}
          className="h-[30px] gap-1.5 rounded-lg px-3 text-[13px]"
        >
          <HugeiconsIcon
            icon={RefreshIcon}
            size={14}
            strokeWidth={1.75}
            aria-hidden
          />
          <span>{retryLabel}</span>
        </Button>

        {homeHref && homeLabel ? (
          <Button
            nativeButton={false}
            variant="outline"
            size="lg"
            render={<Link href={homeHref} />}
            className="h-[30px] rounded-lg px-3 text-[13px]"
          >
            {homeLabel}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
