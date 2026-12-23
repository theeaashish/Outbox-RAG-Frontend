"use client";

import { useEffect, useState, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Copy01Icon,
  RefreshIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
  Tick01Icon,
} from "@hugeicons/core-free-icons";
import { cx } from "@repo/ui";
import { toast } from "sonner";

import { useMessageFeedback } from "@/features/conversations";
import type { FeedbackRating } from "@/features/conversations/types";

interface MessageActionsProps {
  content: string;
  messageId: string;
  conversationId?: string;
  rating?: FeedbackRating | null;
  /** Resubmits the user prompt that produced this reply. */
  onRetry?: () => void;
  /** Fade actions until hover/focus on historical assistant turns. */
  quiet?: boolean;
  className?: string;
}

const ACTION_CLASS =
  "flex size-6.5 cursor-pointer items-center justify-center rounded-md text-neutral-400 transition-colors duration-150 hover:bg-black/[0.05] hover:text-neutral-800 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400/70 active:scale-95 disabled:pointer-events-none disabled:opacity-40 dark:text-neutral-500 dark:hover:bg-white/[0.07] dark:hover:text-neutral-200";

const UP_SELECTED_CLASS =
  "bg-emerald-500/[0.1] text-emerald-700 hover:bg-emerald-500/[0.16] hover:text-emerald-800 dark:bg-emerald-400/[0.14] dark:text-emerald-400";

const DOWN_SELECTED_CLASS =
  "bg-rose-500/[0.1] text-rose-700 hover:bg-rose-500/[0.16] hover:text-rose-800 dark:bg-rose-400/[0.14] dark:text-rose-400";

export function MessageActions({
  content,
  messageId,
  conversationId,
  rating,
  onRetry,
  quiet = false,
  className,
}: MessageActionsProps) {
  const [copied, setCopied] = useState(false);
  const [seenContent, setSeenContent] = useState(content);

  const feedbackMutation = useMessageFeedback(conversationId, messageId);
  const selectedRating = feedbackMutation.isPending
    ? feedbackMutation.variables
    : rating;
  const feedbackDisabled =
    !conversationId || rating === undefined || feedbackMutation.isPending;

  if (seenContent !== content) {
    setSeenContent(content);
    setCopied(false);
  }

  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  async function copyContent() {
    if (!content) return;

    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
    } catch {
      toast.error("Couldn't copy the response");
    }
  }

  function selectRating(next: FeedbackRating) {
    if (feedbackDisabled) return;
    feedbackMutation.mutate(rating === next ? null : next);
  }

  const hideUntilHover = quiet && selectedRating == null;

  return (
    <div
      role="group"
      aria-label="Response actions"
      className={cx(
        "flex items-center gap-0.5 transition-opacity duration-150",
        hideUntilHover &&
          "sm:opacity-0 sm:group-hover/turn:opacity-100 sm:group-focus-within/turn:opacity-100",
        className
      )}
    >
      <ActionButton
        label={copied ? "Copied" : "Copy response"}
        onClick={() => {
          void copyContent();
        }}
        className={
          copied
            ? "text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300"
            : undefined
        }
      >
        {copied ? (
          <HugeiconsIcon
            icon={Tick01Icon}
            size={14}
            strokeWidth={1.8}
            aria-hidden
          />
        ) : (
          <HugeiconsIcon
            icon={Copy01Icon}
            size={14}
            strokeWidth={1.65}
            aria-hidden
          />
        )}
      </ActionButton>

      {onRetry ? (
        <ActionButton label="Ask again" onClick={onRetry}>
          <HugeiconsIcon
            icon={RefreshIcon}
            size={14}
            strokeWidth={1.65}
            aria-hidden
          />
        </ActionButton>
      ) : null}

      <ActionButton
        label="Helpful"
        pressed={selectedRating === "up"}
        disabled={feedbackDisabled}
        onClick={() => selectRating("up")}
        className={selectedRating === "up" ? UP_SELECTED_CLASS : undefined}
      >
        <HugeiconsIcon
          icon={ThumbsUpIcon}
          size={14}
          strokeWidth={selectedRating === "up" ? 2 : 1.65}
          aria-hidden
        />
      </ActionButton>

      <ActionButton
        label="Not helpful"
        pressed={selectedRating === "down"}
        disabled={feedbackDisabled}
        onClick={() => selectRating("down")}
        className={selectedRating === "down" ? DOWN_SELECTED_CLASS : undefined}
      >
        <HugeiconsIcon
          icon={ThumbsDownIcon}
          size={14}
          strokeWidth={selectedRating === "down" ? 2 : 1.65}
          aria-hidden
        />
      </ActionButton>
    </div>
  );
}

function ActionButton({
  label,
  pressed,
  disabled,
  onClick,
  className,
  children,
}: {
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={cx(ACTION_CLASS, className)}
    >
      {children}
    </button>
  );
}
