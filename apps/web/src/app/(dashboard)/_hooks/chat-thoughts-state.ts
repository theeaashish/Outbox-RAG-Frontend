import {
  applyThoughtsProgressEvent,
  createThoughtsTimeline,
  settleThoughtsTimeline,
  type BalancedProgressEvent,
  type ChatFailure,
  type ThoughtsTerminalStatus,
  type ThoughtsTimeline,
} from "@/features/chat";
import type { Message } from "@/features/conversations";

export type ThoughtsDisclosureIntent = "auto" | "manual-open" | "manual-closed";

export type ThoughtsDisclosureTarget =
  | { kind: "active"; runId: string }
  | { kind: "message"; messageId: string };

export interface ThoughtsEntry {
  readonly conversationId: string;
  readonly epoch: number;
  readonly runId: string;
  readonly timeline: ThoughtsTimeline;
  readonly assistantMessageId?: string;
  readonly hasTextContent: boolean;
  readonly visible: boolean;
  readonly disclosureIntent: ThoughtsDisclosureIntent;
  readonly failure?: ChatFailure;
}

export interface ChatThoughtsState {
  readonly conversationId: string;
  readonly active: ThoughtsEntry | null;
  readonly byMessageId: ReadonlyMap<string, ThoughtsEntry>;
}

export interface ThoughtsRunBinding {
  conversationId: string;
  epoch: number;
  runId: string;
}

export type ChatThoughtsAction =
  | ({ type: "reserve" } & ThoughtsRunBinding)
  | ({ type: "progress" } & ThoughtsRunBinding & {
        event: BalancedProgressEvent;
      })
  | ({ type: "attach-assistant" } & ThoughtsRunBinding & {
        assistantMessageId: string;
      })
  | ({ type: "text-content" } & ThoughtsRunBinding)
  | {
      type: "settle";
      conversationId: string;
      epoch: number;
      runId?: string;
      outcome: ThoughtsTerminalStatus;
      failure?: ChatFailure;
    }
  | {
      type: "reconcile";
      conversationId: string;
      epoch: number;
      runId?: string;
      canonicalHistory: readonly Pick<Message, "id" | "role">[];
    }
  | { type: "clear-active"; conversationId?: string }
  | { type: "set-disclosure"; target: ThoughtsDisclosureTarget; open: boolean };

export function createChatThoughtsState(
  conversationId: string
): ChatThoughtsState {
  return {
    conversationId,
    active: null,
    byMessageId: new Map(),
  };
}

export function toThoughtsBinding(run: {
  conversationId: string;
  epoch: number;
  runId?: string;
}): { conversationId: string; epoch: number; runId?: string } {
  return {
    conversationId: run.conversationId,
    epoch: run.epoch,
    ...(run.runId !== undefined ? { runId: run.runId } : {}),
  };
}

export function isThoughtsEntryExpanded(
  entry: Pick<ThoughtsEntry, "disclosureIntent" | "hasTextContent">
): boolean {
  if (entry.disclosureIntent === "manual-open") return true;
  if (entry.disclosureIntent === "manual-closed") return false;
  return !entry.hasTextContent;
}

export function shouldSuppressEmptyAssistantPlaceholder(options: {
  settlement: "idle" | "stopping" | "reconciling";
  hasFailure: boolean;
  activeThoughts: ThoughtsEntry | null;
}): boolean {
  if (options.settlement === "stopping" || options.hasFailure) return true;
  const active = options.activeThoughts;
  if (!active) return false;
  return (
    active.visible ||
    active.timeline.status === "stopped" ||
    active.timeline.status === "error"
  );
}

function matchesActiveRun(
  state: ChatThoughtsState,
  binding: { conversationId: string; epoch: number; runId?: string }
): ThoughtsEntry | null {
  const active = state.active;
  if (!active) return null;
  if (
    state.conversationId !== binding.conversationId ||
    active.conversationId !== binding.conversationId ||
    active.epoch !== binding.epoch
  ) {
    return null;
  }
  if (binding.runId !== undefined && active.runId !== binding.runId) {
    return null;
  }
  return active;
}

function settleTimelineWithErrorOverride(
  timeline: ThoughtsTimeline,
  outcome: ThoughtsTerminalStatus
): ThoughtsTimeline {
  if (timeline.status === "running") {
    return settleThoughtsTimeline(timeline, outcome);
  }
  // A late RUN_ERROR can supersede an earlier RUN_FINISHED during final flush.
  if (outcome === "error" && timeline.status === "completed") {
    return { ...timeline, status: "error" };
  }
  return timeline;
}

function updateDisclosure(
  state: ChatThoughtsState,
  target: ThoughtsDisclosureTarget,
  open: boolean
): ChatThoughtsState {
  const disclosureIntent = open ? "manual-open" : "manual-closed";
  const active = state.active;
  const matchesActive =
    target.kind === "active"
      ? active?.runId === target.runId
      : active?.assistantMessageId === target.messageId;
  if (active && matchesActive) {
    if (active.disclosureIntent === disclosureIntent) return state;
    return { ...state, active: { ...active, disclosureIntent } };
  }
  if (target.kind !== "message") return state;
  const entry = state.byMessageId.get(target.messageId);
  if (!entry || entry.disclosureIntent === disclosureIntent) return state;

  const byMessageId = new Map(state.byMessageId);
  byMessageId.set(target.messageId, { ...entry, disclosureIntent });
  return { ...state, byMessageId };
}

export function chatThoughtsReducer(
  state: ChatThoughtsState,
  action: ChatThoughtsAction
): ChatThoughtsState {
  switch (action.type) {
    case "reserve":
      if (
        state.conversationId !== action.conversationId ||
        !action.runId.length
      ) {
        return state;
      }
      return {
        ...state,
        active: {
          conversationId: action.conversationId,
          epoch: action.epoch,
          runId: action.runId,
          timeline: createThoughtsTimeline(action.runId),
          hasTextContent: false,
          visible: false,
          disclosureIntent: "auto",
        },
      };

    case "progress": {
      const active = matchesActiveRun(state, action);
      if (!active || active.timeline.status !== "running") return state;
      const nextTimeline = applyThoughtsProgressEvent(
        active.timeline,
        action.event
      );
      if (nextTimeline === active.timeline) return state;
      return {
        ...state,
        active: {
          ...active,
          timeline: nextTimeline,
          visible: active.visible || nextTimeline.steps.length > 0,
        },
      };
    }

    case "attach-assistant": {
      const active = matchesActiveRun(state, action);
      if (!active || active.assistantMessageId || !action.assistantMessageId) {
        return state;
      }
      return {
        ...state,
        active: { ...active, assistantMessageId: action.assistantMessageId },
      };
    }

    case "text-content": {
      const active = matchesActiveRun(state, action);
      if (!active || active.hasTextContent) return state;
      return { ...state, active: { ...active, hasTextContent: true } };
    }

    case "settle": {
      const active = matchesActiveRun(state, action);
      if (!active) return state;
      const nextTimeline = settleTimelineWithErrorOverride(
        active.timeline,
        action.outcome
      );
      const nextVisible =
        active.visible ||
        nextTimeline.steps.length > 0 ||
        action.outcome === "stopped" ||
        action.outcome === "error";
      const nextFailure =
        action.outcome === "error"
          ? (action.failure ?? active.failure)
          : undefined;
      if (
        nextTimeline === active.timeline &&
        nextVisible === active.visible &&
        nextFailure === active.failure
      ) {
        return state;
      }
      return {
        ...state,
        active: {
          ...active,
          timeline: nextTimeline,
          visible: nextVisible,
          ...(nextFailure ? { failure: nextFailure } : {}),
        },
      };
    }

    case "reconcile": {
      const active = matchesActiveRun(state, action);
      if (!active) return state;
      if (
        active.timeline.status === "error" ||
        active.timeline.status === "stopped"
      ) {
        return state;
      }
      const nextTimeline =
        active.timeline.status === "running"
          ? settleThoughtsTimeline(active.timeline, "completed")
          : active.timeline;
      const assistantMessageId = active.assistantMessageId;
      const hasMatchingAssistant =
        assistantMessageId !== undefined &&
        action.canonicalHistory.some(
          (message) =>
            message.id === assistantMessageId && message.role === "assistant"
        );
      if (!hasMatchingAssistant || nextTimeline.steps.length === 0) {
        return { ...state, active: null };
      }
      const nextByMessageId = new Map(state.byMessageId);
      nextByMessageId.set(assistantMessageId, {
        ...active,
        timeline: nextTimeline,
        visible: true,
      });
      return { ...state, active: null, byMessageId: nextByMessageId };
    }

    case "clear-active":
      if (
        action.conversationId !== undefined &&
        state.conversationId !== action.conversationId
      ) {
        return state;
      }
      return state.active ? { ...state, active: null } : state;

    case "set-disclosure":
      return updateDisclosure(state, action.target, action.open);
  }
}
