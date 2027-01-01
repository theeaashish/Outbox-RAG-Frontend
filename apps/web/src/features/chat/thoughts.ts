import type { BalancedProgressEvent, BalancedStepName } from "./ag-ui-progress";

export const MAX_THOUGHT_STEPS = 24;
export const MAX_THOUGHT_ITEMS_PER_STEP = 16;
export const MAX_SEEN_PROGRESS_IDS = 128;
export const MAX_THOUGHT_SUMMARY_LENGTH = 500;
export const MAX_TOOL_ARGS_BUFFER_LENGTH = 4_096;
export const MAX_SEARCH_QUERY_LENGTH = 500;

export type ThoughtsRunStatus = "running" | "completed" | "stopped" | "error";
export type ThoughtsTerminalStatus = Exclude<ThoughtsRunStatus, "running">;
export type ThoughtsSearchStatus = "running" | "ok" | "error" | "stopped";

export interface ThoughtsSummaryItem {
  kind: "summary";
  id: string;
  text: string;
  status: ThoughtsRunStatus;
  truncated?: boolean;
}

export interface ThoughtsSearchItem {
  kind: "search";
  id: string;
  query?: string;
  argsClosed: boolean;
  status: ThoughtsSearchStatus;
  matches?: number;
  documents: readonly string[];
  errorCode?: "search_unavailable";
}

export type ThoughtsItem = ThoughtsSummaryItem | ThoughtsSearchItem;

export interface ThoughtsStep {
  id: string;
  name: BalancedStepName;
  passIndex: number;
  status: ThoughtsRunStatus;
  items: readonly ThoughtsItem[];
}

interface ToolArgsBuffer {
  text: string;
  overflowed: boolean;
}

interface ThoughtsInternalState {
  activeStepId?: string;
  activeStepName?: BalancedStepName;
  activeSpanId?: string;
  activeSummaryId?: string;
  toolArgs: ReadonlyMap<string, ToolArgsBuffer>;
  closedSpanIds: ReadonlySet<string>;
  seenResultIds: ReadonlySet<string>;
}

export interface ThoughtsTimeline {
  runId: string;
  status: ThoughtsRunStatus;
  parentMessageId?: string;
  steps: readonly ThoughtsStep[];
  internal?: ThoughtsInternalState;
}

type StepEvent = Extract<
  BalancedProgressEvent,
  { type: "STEP_STARTED" | "STEP_FINISHED" }
>;
type ReasoningEvent = Extract<
  BalancedProgressEvent,
  {
    type:
      | "REASONING_START"
      | "REASONING_END"
      | "REASONING_MESSAGE_START"
      | "REASONING_MESSAGE_CONTENT"
      | "REASONING_MESSAGE_END";
  }
>;
type ToolEvent = Extract<
  BalancedProgressEvent,
  {
    type:
      | "TOOL_CALL_START"
      | "TOOL_CALL_ARGS"
      | "TOOL_CALL_END"
      | "TOOL_CALL_RESULT";
  }
>;

export function createThoughtsTimeline(runId: string): ThoughtsTimeline {
  return {
    runId,
    status: "running",
    steps: [],
    internal: {
      toolArgs: new Map(),
      closedSpanIds: new Set(),
      seenResultIds: new Set(),
    },
  };
}

export function getActiveThoughtsStep(
  timeline: ThoughtsTimeline
): ThoughtsStep | undefined {
  const id = timeline.internal?.activeStepId;
  return id ? timeline.steps.find((s) => s.id === id) : undefined;
}

function appendBounded(existing: string, delta: string, maxLength: number) {
  if (existing.length >= maxLength) return { value: existing, truncated: true };
  const room = maxLength - existing.length;
  return delta.length > room
    ? { value: existing + delta.slice(0, room), truncated: true }
    : { value: existing + delta, truncated: false };
}

function parseSearchQuery(raw: string): string | undefined {
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed) ||
      !("query" in parsed) ||
      !Object.hasOwn(parsed, "query") ||
      typeof parsed.query !== "string"
    ) {
      return undefined;
    }
    const trimmed = parsed.query.trim();
    return trimmed ? trimmed.slice(0, MAX_SEARCH_QUERY_LENGTH) : undefined;
  } catch {
    return undefined;
  }
}

function replaceStep(
  steps: readonly ThoughtsStep[],
  stepId: string,
  fn: (step: ThoughtsStep) => ThoughtsStep
): readonly ThoughtsStep[] {
  const i = steps.findIndex((s) => s.id === stepId);
  if (i === -1) return steps;
  const next = fn(steps[i]!);
  if (next === steps[i]) return steps;
  const copy = steps.slice();
  copy[i] = next;
  return copy;
}

function replaceItem(
  steps: readonly ThoughtsStep[],
  stepId: string,
  itemId: string,
  fn: (item: ThoughtsItem) => ThoughtsItem
): readonly ThoughtsStep[] {
  return replaceStep(steps, stepId, (step) => {
    const i = step.items.findIndex((item) => item.id === itemId);
    if (i === -1) return step;
    const next = fn(step.items[i]!);
    if (next === step.items[i]) return step;
    const items = step.items.slice();
    items[i] = next;
    return { ...step, items };
  });
}

function hasItem(
  steps: readonly ThoughtsStep[],
  kind: ThoughtsItem["kind"],
  id: string
): boolean {
  return steps.some((s) => s.items.some((i) => i.kind === kind && i.id === id));
}

function findRunningSearch(steps: readonly ThoughtsStep[], toolCallId: string) {
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i]!;
    const item = step.items.find(
      (c): c is ThoughtsSearchItem =>
        c.kind === "search" && c.id === toolCallId && c.status === "running"
    );
    if (item) return { stepId: step.id, item };
  }
  return undefined;
}

function closeSummary(
  steps: readonly ThoughtsStep[],
  internal: ThoughtsInternalState
): readonly ThoughtsStep[] {
  const { activeStepId, activeSummaryId } = internal;
  if (!activeStepId || !activeSummaryId) return steps;
  return replaceItem(steps, activeStepId, activeSummaryId, (item) =>
    item.kind === "summary" && item.status === "running"
      ? { ...item, status: "completed" }
      : item
  );
}

function withMapSet<K, V>(map: ReadonlyMap<K, V>, k: K, v: V) {
  const next = new Map(map);
  next.set(k, v);
  return next;
}

function withMapDel<K, V>(map: ReadonlyMap<K, V>, k: K) {
  if (!map.has(k)) return map;
  const next = new Map(map);
  next.delete(k);
  return next;
}

function withSetAdd<T>(set: ReadonlySet<T>, v: T) {
  if (set.has(v)) return set;
  const next = new Set(set);
  next.add(v);
  return next;
}

function applyStep(
  timeline: ThoughtsTimeline,
  internal: ThoughtsInternalState,
  event: StepEvent
): ThoughtsTimeline {
  if (event.type === "STEP_STARTED") {
    const name = event.stepName;
    if (
      internal.activeStepId ||
      timeline.steps.length >= MAX_THOUGHT_STEPS ||
      timeline.steps.some((s) => s.name === "synthesizing") ||
      (name !== "retrieving" && timeline.steps.some((s) => s.name === name))
    ) {
      return timeline;
    }
    const passIndex = timeline.steps.filter((s) => s.name === name).length;
    const id = `${name}-${passIndex}`;
    return {
      ...timeline,
      steps: [
        ...timeline.steps,
        { id, name, passIndex, status: "running", items: [] },
      ],
      internal: { ...internal, activeStepId: id, activeStepName: name },
    };
  }

  if (!internal.activeStepId || internal.activeStepName !== event.stepName) {
    return timeline;
  }

  const nextSteps = replaceStep(
    closeSummary(timeline.steps, internal),
    internal.activeStepId,
    (step) =>
      step.status === "running" ? { ...step, status: "completed" } : step
  );

  return {
    ...timeline,
    steps: nextSteps,
    internal: {
      toolArgs:
        internal.activeStepName === "retrieving"
          ? new Map()
          : internal.toolArgs,
      closedSpanIds: internal.activeSpanId
        ? withSetAdd(internal.closedSpanIds, internal.activeSpanId)
        : internal.closedSpanIds,
      seenResultIds: internal.seenResultIds,
    },
  };
}

function applyReasoning(
  timeline: ThoughtsTimeline,
  internal: ThoughtsInternalState,
  event: ReasoningEvent
): ThoughtsTimeline {
  const stepId = internal.activeStepId;
  const stepName = internal.activeStepName;
  if (!stepId || (stepName !== "planning" && stepName !== "refining")) {
    return timeline;
  }

  switch (event.type) {
    case "REASONING_START":
      if (
        internal.activeSpanId ||
        internal.closedSpanIds.has(event.messageId) ||
        internal.closedSpanIds.size >= MAX_SEEN_PROGRESS_IDS
      ) {
        return timeline;
      }
      return {
        ...timeline,
        internal: { ...internal, activeSpanId: event.messageId },
      };

    case "REASONING_END":
      if (internal.activeSpanId !== event.messageId) return timeline;
      return {
        ...timeline,
        steps: closeSummary(timeline.steps, internal),
        internal: {
          ...internal,
          activeSpanId: undefined,
          activeSummaryId: undefined,
          closedSpanIds: withSetAdd(internal.closedSpanIds, event.messageId),
        },
      };

    case "REASONING_MESSAGE_START": {
      if (
        !internal.activeSpanId ||
        internal.activeSummaryId ||
        hasItem(timeline.steps, "summary", event.messageId)
      ) {
        return timeline;
      }
      const step = timeline.steps.find((s) => s.id === stepId);
      if (!step || step.items.length >= MAX_THOUGHT_ITEMS_PER_STEP) {
        return timeline;
      }
      const item: ThoughtsSummaryItem = {
        kind: "summary",
        id: event.messageId,
        text: "",
        status: "running",
      };
      return {
        ...timeline,
        steps: replaceStep(timeline.steps, stepId, (s) => ({
          ...s,
          items: [...s.items, item],
        })),
        internal: { ...internal, activeSummaryId: event.messageId },
      };
    }

    case "REASONING_MESSAGE_CONTENT": {
      if (internal.activeSummaryId !== event.messageId) return timeline;
      const nextSteps = replaceItem(
        timeline.steps,
        stepId,
        event.messageId,
        (item) => {
          if (item.kind !== "summary" || item.status !== "running") return item;
          const next = appendBounded(
            item.text,
            event.delta,
            MAX_THOUGHT_SUMMARY_LENGTH
          );
          if (
            next.value === item.text &&
            Boolean(item.truncated) === next.truncated
          ) {
            return item;
          }
          return {
            ...item,
            text: next.value,
            ...(next.truncated ? { truncated: true } : {}),
          };
        }
      );
      return nextSteps === timeline.steps
        ? timeline
        : { ...timeline, steps: nextSteps };
    }

    case "REASONING_MESSAGE_END":
      if (internal.activeSummaryId !== event.messageId) return timeline;
      return {
        ...timeline,
        steps: closeSummary(timeline.steps, internal),
        internal: { ...internal, activeSummaryId: undefined },
      };
  }
}

function applyTool(
  timeline: ThoughtsTimeline,
  internal: ThoughtsInternalState,
  event: ToolEvent
): ThoughtsTimeline {
  switch (event.type) {
    case "TOOL_CALL_START": {
      const stepId = internal.activeStepId;
      if (
        !stepId ||
        internal.activeStepName !== "retrieving" ||
        hasItem(timeline.steps, "search", event.toolCallId) ||
        (event.parentMessageId !== undefined &&
          timeline.parentMessageId !== undefined &&
          event.parentMessageId !== timeline.parentMessageId)
      ) {
        return timeline;
      }
      const step = timeline.steps.find((s) => s.id === stepId);
      if (!step || step.items.length >= MAX_THOUGHT_ITEMS_PER_STEP) {
        return timeline;
      }
      const item: ThoughtsSearchItem = {
        kind: "search",
        id: event.toolCallId,
        argsClosed: false,
        status: "running",
        documents: [],
      };
      return {
        ...timeline,
        ...(timeline.parentMessageId === undefined &&
        event.parentMessageId !== undefined
          ? { parentMessageId: event.parentMessageId }
          : {}),
        steps: replaceStep(timeline.steps, stepId, (s) => ({
          ...s,
          items: [...s.items, item],
        })),
        internal: {
          ...internal,
          toolArgs: withMapSet(internal.toolArgs, event.toolCallId, {
            text: "",
            overflowed: false,
          }),
        },
      };
    }

    case "TOOL_CALL_ARGS": {
      const buf = internal.toolArgs.get(event.toolCallId);
      if (!buf || buf.overflowed) return timeline;
      const next = appendBounded(
        buf.text,
        event.delta,
        MAX_TOOL_ARGS_BUFFER_LENGTH
      );
      return {
        ...timeline,
        internal: {
          ...internal,
          toolArgs: withMapSet(internal.toolArgs, event.toolCallId, {
            text: next.truncated ? "" : next.value,
            overflowed: next.truncated,
          }),
        },
      };
    }

    case "TOOL_CALL_END": {
      const buf = internal.toolArgs.get(event.toolCallId);
      const loc = findRunningSearch(timeline.steps, event.toolCallId);
      if (!buf || !loc) return timeline;
      const query = buf.overflowed ? undefined : parseSearchQuery(buf.text);
      return {
        ...timeline,
        steps: replaceItem(timeline.steps, loc.stepId, event.toolCallId, (i) =>
          i.kind === "search" && i.status === "running" && !i.argsClosed
            ? {
                ...i,
                argsClosed: true,
                ...(query !== undefined ? { query } : {}),
              }
            : i
        ),
        internal: {
          ...internal,
          toolArgs: withMapDel(internal.toolArgs, event.toolCallId),
        },
      };
    }

    case "TOOL_CALL_RESULT": {
      if (
        internal.seenResultIds.has(event.messageId) ||
        internal.seenResultIds.size >= MAX_SEEN_PROGRESS_IDS
      ) {
        return timeline;
      }
      const loc = findRunningSearch(timeline.steps, event.toolCallId);
      if (!loc) return timeline;
      const buf = internal.toolArgs.get(event.toolCallId);
      const query =
        loc.item.query ??
        (buf && !buf.overflowed ? parseSearchQuery(buf.text) : undefined);

      return {
        ...timeline,
        steps: replaceItem(
          timeline.steps,
          loc.stepId,
          event.toolCallId,
          (i) => {
            if (i.kind !== "search" || i.status !== "running") return i;
            const base = {
              ...i,
              argsClosed: true,
              ...(query !== undefined ? { query } : {}),
            };
            return event.outcome.status === "error"
              ? {
                  ...base,
                  status: "error",
                  documents: [],
                  errorCode: event.outcome.code,
                }
              : {
                  ...base,
                  status: "ok",
                  matches: event.outcome.matches,
                  documents: event.outcome.documents,
                };
          }
        ),
        internal: {
          ...internal,
          toolArgs: withMapDel(internal.toolArgs, event.toolCallId),
          seenResultIds: withSetAdd(internal.seenResultIds, event.messageId),
        },
      };
    }
  }
}

export function applyThoughtsProgressEvent(
  timeline: ThoughtsTimeline,
  event: BalancedProgressEvent
): ThoughtsTimeline {
  const internal = timeline.internal;
  if (timeline.status !== "running" || !internal) return timeline;

  switch (event.type) {
    case "STEP_STARTED":
    case "STEP_FINISHED":
      return applyStep(timeline, internal, event);
    case "REASONING_START":
    case "REASONING_END":
    case "REASONING_MESSAGE_START":
    case "REASONING_MESSAGE_CONTENT":
    case "REASONING_MESSAGE_END":
      return applyReasoning(timeline, internal, event);
    case "TOOL_CALL_START":
    case "TOOL_CALL_ARGS":
    case "TOOL_CALL_END":
    case "TOOL_CALL_RESULT":
      return applyTool(timeline, internal, event);
  }
}

export function settleThoughtsTimeline(
  timeline: ThoughtsTimeline,
  outcome: ThoughtsTerminalStatus
): ThoughtsTimeline {
  if (timeline.status !== "running") return timeline;

  const stepTarget: ThoughtsRunStatus =
    outcome === "completed" ? "completed" : outcome;
  const searchTarget: ThoughtsSearchStatus =
    outcome === "error" ? "error" : "stopped";

  const steps = timeline.steps.map((step) => {
    let changed = false;
    const items = step.items.map((item) => {
      if (item.status !== "running") return item;
      changed = true;
      return item.kind === "summary"
        ? { ...item, status: stepTarget }
        : { ...item, argsClosed: true, status: searchTarget };
    });
    if (step.status !== "running" && !changed) return step;
    return {
      ...step,
      status: step.status === "running" ? stepTarget : step.status,
      items: changed ? items : step.items,
    };
  });

  // Settled timelines drop internal bookkeeping and transient buffers.
  return {
    runId: timeline.runId,
    status: outcome,
    ...(timeline.parentMessageId !== undefined
      ? { parentMessageId: timeline.parentMessageId }
      : {}),
    steps,
  };
}
