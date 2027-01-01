import type { ChatMessage } from "@/features/chat";
import type { EvictedRow } from "@/lib/cursor-pages";
import type { ThoughtsEntry } from "../_hooks/chat-thoughts-state";

export interface TranscriptMessageRow {
  readonly kind: "message";
  readonly id: string;
  readonly message: ChatMessage;
  /** True when the row directly follows its own Thoughts timeline row. */
  readonly compactTop: boolean;
}

export interface TranscriptThoughtsRow {
  readonly kind: "thoughts";
  readonly id: string;
  readonly entry: ThoughtsEntry;
  readonly messageId?: string;
}

export type TranscriptRow = TranscriptMessageRow | TranscriptThoughtsRow;
export type TranscriptOlderRow = TranscriptRow | EvictedRow;

/** Stable view-only row key shared across pre-text, streaming, and canonical history replacement. */
export function thoughtsRowId(runId: string): string {
  return `thoughts:${runId}`;
}

export function buildTranscriptRows({
  older,
  recent,
  activeThoughts,
  thoughtsByMessageId,
}: {
  older: readonly (ChatMessage | EvictedRow)[];
  recent: readonly ChatMessage[];
  activeThoughts?: ThoughtsEntry | null;
  thoughtsByMessageId?: ReadonlyMap<string, ThoughtsEntry>;
}): {
  olderRows: TranscriptOlderRow[];
  recentRows: TranscriptRow[];
} {
  const visibleActive = activeThoughts?.visible ? activeThoughts : null;
  const activeRunId = visibleActive?.runId;
  const emittedRunIds = new Set<string>();
  let activePlaced = false;

  const resolveThoughtsRow = (
    message: ChatMessage
  ): TranscriptThoughtsRow | null => {
    if (message.role !== "assistant") return null;

    if (
      visibleActive &&
      !activePlaced &&
      visibleActive.assistantMessageId === message.id
    ) {
      activePlaced = true;
      emittedRunIds.add(visibleActive.runId);
      return {
        kind: "thoughts",
        id: thoughtsRowId(visibleActive.runId),
        entry: visibleActive,
        messageId: message.id,
      };
    }

    const completed = thoughtsByMessageId?.get(message.id);
    if (
      completed &&
      completed.visible &&
      completed.timeline.steps.length > 0 &&
      completed.runId !== activeRunId &&
      !emittedRunIds.has(completed.runId)
    ) {
      emittedRunIds.add(completed.runId);
      return {
        kind: "thoughts",
        id: thoughtsRowId(completed.runId),
        entry: completed,
        messageId: message.id,
      };
    }

    return null;
  };

  const olderRows: TranscriptOlderRow[] = [];
  for (const item of older) {
    if ("evictedCursor" in item) {
      olderRows.push(item);
      continue;
    }
    const thoughtsRow = resolveThoughtsRow(item);
    if (thoughtsRow) olderRows.push(thoughtsRow);
    olderRows.push({
      kind: "message",
      id: item.id,
      message: item,
      compactTop: thoughtsRow !== null,
    });
  }

  const recentRows: TranscriptRow[] = [];
  for (const message of recent) {
    const thoughtsRow = resolveThoughtsRow(message);
    if (thoughtsRow) recentRows.push(thoughtsRow);
    recentRows.push({
      kind: "message",
      id: message.id,
      message,
      compactTop: thoughtsRow !== null,
    });
  }

  // Before the assistant row exists, or after pre-answer rollback/stop/error,
  // keep the active timeline in the run-level slot at the end of recent rows.
  if (visibleActive && !activePlaced) {
    recentRows.push({
      kind: "thoughts",
      id: thoughtsRowId(visibleActive.runId),
      entry: visibleActive,
      ...(visibleActive.assistantMessageId
        ? { messageId: visibleActive.assistantMessageId }
        : {}),
    });
  }

  return { olderRows, recentRows };
}
