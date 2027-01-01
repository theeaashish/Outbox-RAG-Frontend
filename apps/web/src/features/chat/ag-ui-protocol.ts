import { z } from "zod";
import type { UseChatOptions } from "@tanstack/ai-react";
import { isApiError } from "@/lib/api";
import type { ChatSource } from "./types";

const sourceSchema = z.looseObject({
  id: z.uuid().optional(),
  citation: z.number().int().positive(),
  is_cited: z.boolean().optional(),
  document_id: z.uuid().nullable().optional(),
  document_name: z.string(),
  chunk_index: z.number().int().nonnegative(),
  score: z.number().nullable().optional(),
  page_start: z.number().int().nullable().optional(),
  page_end: z.number().int().nullable().optional(),
});

const legacyMetadataSchema = z.strictObject({
  conversationId: z.uuid(),
  sourceCount: z.number().int().nonnegative(),
});

export const balancedMetadataSchema = z.strictObject({
  conversationId: z.uuid(),
  effort: z.literal("balanced"),
});

export function isBalancedMetadataValue(
  value: unknown,
  conversationId: string
): boolean {
  const parsed = balancedMetadataSchema.safeParse(value);
  return parsed.success && parsed.data.conversationId === conversationId;
}

const metadataSchema = z.union([legacyMetadataSchema, balancedMetadataSchema]);

const citationsSchema = z.strictObject({
  sources: z.array(
    sourceSchema.extend({
      source_order: z.number().int().nonnegative().optional(),
      document_chunk_id: z.uuid().nullable().optional(),
    })
  ),
});

// Final sources accept the current camelCase payload and legacy snake_case.
const sourcesFinalSourceSchema = sourceSchema
  .partial({ document_name: true, chunk_index: true })
  .extend({
    documentId: sourceSchema.shape.document_id,
    documentName: sourceSchema.shape.document_name.optional(),
    chunkIndex: sourceSchema.shape.chunk_index.optional(),
    isCited: sourceSchema.shape.is_cited,
  })
  .transform(
    (item): ChatSource => ({
      id: item.id,
      citation: item.citation,
      document_id: item.document_id ?? item.documentId ?? null,
      document_name: item.document_name ?? item.documentName ?? "",
      chunk_index: item.chunk_index ?? item.chunkIndex ?? 0,
      score: item.score ?? null,
      is_cited: item.is_cited ?? item.isCited ?? false,
      page_start: item.page_start ?? null,
      page_end: item.page_end ?? null,
    })
  );

const sourcesFinalSchema = z.strictObject({
  sources: z.array(sourcesFinalSourceSchema),
});

const conversationTitleSchema = z.strictObject({
  conversationId: z.string().min(1),
  title: z.string().trim().min(1),
});

export type ChatMetadataEvent = z.infer<typeof metadataSchema>;
export type ChatCitationsEvent = z.infer<typeof citationsSchema>;
export type ChatSourcesFinalEvent = z.infer<typeof sourcesFinalSchema>;
export type ChatConversationTitleEvent = z.infer<
  typeof conversationTitleSchema
>;
export type ChatStreamChunk = Parameters<
  NonNullable<UseChatOptions["onChunk"]>
>[0];

export type AgUiRunPhase =
  | "awaiting-start"
  | "active"
  | "stopping"
  | "terminal";

export type AgUiRunTerminal =
  | { type: "finished" }
  | { type: "cancelled" }
  | { type: "error"; code?: string };

export interface AgUiRunFence {
  conversationId: string;
  epoch: number;
  phase: AgUiRunPhase;
  runId?: string;
  sourceCount?: number;
  effort?: "balanced";
  metadataSeen: boolean;
  citationsSeen: boolean;
  assistantMessageId?: string;
  textContentSeen?: boolean;
  sourcesFinalSeen?: boolean;
  textEnded?: boolean;
  terminal?: AgUiRunTerminal;
}

export type RunEventResult = "accepted" | "ignored" | "protocol-error";
export type CustomEventResult =
  | { type: "ignored" }
  | { type: "accepted" }
  | { type: "citations"; sources: ChatCitationsEvent["sources"] }
  | { type: "sources.final"; sources: ChatSource[] }
  | { type: "conversation.title"; conversationId: string; title: string }
  | { type: "protocol-error" };

export type ChatFailureKind =
  | "validation"
  | "effort-unavailable"
  | "authentication"
  | "authorization"
  | "not-found"
  | "timeout"
  | "output-limit"
  | "provider"
  | "persistence"
  | "transport"
  | "protocol"
  | "internal"
  | "unexpected";

export const BALANCED_DISABLED_BACKEND_MESSAGE =
  "Balanced mode is not enabled yet";

export function isBalancedDisabledError(error: unknown): boolean {
  if (!isApiError(error) || error.status !== 400) return false;
  const data = error.data;
  if (typeof data !== "object" || data === null) return false;
  const nested = "error" in data ? data.error : null;
  if (typeof nested !== "object" || nested === null) return false;
  return (
    "message" in nested && nested.message === BALANCED_DISABLED_BACKEND_MESSAGE
  );
}

export interface ChatFailure {
  kind: ChatFailureKind;
  message: string;
  reconcile: boolean;
}

export function observeRunEvent(
  run: AgUiRunFence,
  chunk: ChatStreamChunk
): RunEventResult {
  if (run.phase === "stopping" || run.terminal?.type === "error")
    return "ignored";

  // A failure can precede RUN_STARTED or supersede success during the final flush.
  if (chunk.type === "RUN_ERROR") {
    run.terminal = {
      type: "error",
      ...(typeof chunk.code === "string" ? { code: chunk.code } : {}),
    };
    run.phase = "terminal";
    return "accepted";
  }

  if (run.phase === "terminal") return "ignored";

  if (chunk.type === "RUN_STARTED") {
    if (
      run.phase !== "awaiting-start" ||
      chunk.threadId !== run.conversationId ||
      typeof chunk.runId !== "string" ||
      chunk.runId.length === 0
    ) {
      return "protocol-error";
    }

    run.runId = chunk.runId;
    run.phase = "active";
    return "accepted";
  }

  if (run.phase !== "active") return "protocol-error";

  if (chunk.type === "TEXT_MESSAGE_START") {
    if (
      !run.metadataSeen ||
      !run.citationsSeen ||
      run.assistantMessageId ||
      run.sourcesFinalSeen ||
      typeof chunk.messageId !== "string" ||
      chunk.messageId.length === 0 ||
      chunk.role !== "assistant"
    ) {
      return "protocol-error";
    }
    run.assistantMessageId = chunk.messageId;
    return "accepted";
  }

  if (chunk.type === "TEXT_MESSAGE_CONTENT") {
    if (
      !run.metadataSeen ||
      !run.citationsSeen ||
      !run.assistantMessageId ||
      run.textEnded ||
      run.sourcesFinalSeen ||
      chunk.messageId !== run.assistantMessageId ||
      typeof chunk.delta !== "string"
    ) {
      return "protocol-error";
    }
    if (chunk.delta.length > 0) {
      run.textContentSeen = true;
    }
    return "accepted";
  }

  if (chunk.type === "TEXT_MESSAGE_END") {
    if (
      !run.metadataSeen ||
      !run.citationsSeen ||
      !run.assistantMessageId ||
      chunk.messageId !== run.assistantMessageId ||
      run.textEnded
    ) {
      return "protocol-error";
    }
    run.textEnded = true;
    return "accepted";
  }

  if (chunk.type === "RUN_FINISHED") {
    if (chunk.runId !== run.runId || chunk.threadId !== run.conversationId) {
      return "protocol-error";
    }

    // TanStack forwards AG-UI 1.0 cancellation but its types only list success and interrupt.
    const outcome: string | undefined = chunk.outcome?.type;
    if (outcome === "cancelled") {
      run.terminal = { type: "cancelled" };
    } else {
      if (
        (outcome !== undefined && outcome !== "success") ||
        !run.metadataSeen ||
        !run.citationsSeen ||
        !run.textContentSeen ||
        !run.sourcesFinalSeen ||
        !run.textEnded
      ) {
        return "protocol-error";
      }
      run.terminal = { type: "finished" };
    }
    run.phase = "terminal";
    return "accepted";
  }

  return "ignored";
}

export function observeCustomEvent(
  run: AgUiRunFence,
  eventType: string,
  data: unknown
): CustomEventResult {
  if (run.phase !== "active") return { type: "protocol-error" };

  if (eventType === "metadata") {
    const parsed = metadataSchema.safeParse(data);
    if (
      !parsed.success ||
      run.metadataSeen ||
      run.citationsSeen ||
      run.assistantMessageId ||
      run.sourcesFinalSeen ||
      run.textEnded ||
      parsed.data.conversationId !== run.conversationId
    ) {
      return { type: "protocol-error" };
    }

    run.metadataSeen = true;
    if ("sourceCount" in parsed.data) {
      run.sourceCount = parsed.data.sourceCount;
      run.effort = undefined;
    } else {
      run.sourceCount = undefined;
      run.effort = "balanced";
    }
    return { type: "accepted" };
  }

  if (eventType === "citations") {
    const parsed = citationsSchema.safeParse(data);
    if (
      !parsed.success ||
      !run.metadataSeen ||
      run.citationsSeen ||
      run.assistantMessageId ||
      run.sourcesFinalSeen ||
      run.textEnded ||
      (run.sourceCount !== undefined
        ? parsed.data.sources.length !== run.sourceCount
        : run.effort !== "balanced")
    ) {
      return { type: "protocol-error" };
    }

    run.citationsSeen = true;
    return { type: "citations", sources: parsed.data.sources };
  }

  if (eventType === "sources.final") {
    const parsed = sourcesFinalSchema.safeParse(data);
    if (
      !parsed.success ||
      !run.metadataSeen ||
      !run.citationsSeen ||
      !run.assistantMessageId ||
      !run.textContentSeen ||
      run.sourcesFinalSeen ||
      run.textEnded
    ) {
      return { type: "protocol-error" };
    }

    run.sourcesFinalSeen = true;
    return { type: "sources.final", sources: parsed.data.sources };
  }

  if (eventType === "conversation.title") {
    const parsed = conversationTitleSchema.safeParse(data);
    if (
      !parsed.success ||
      !run.metadataSeen ||
      !run.citationsSeen ||
      parsed.data.conversationId !== run.conversationId
    ) {
      // Title updates are non-fatal; ignore malformed or out-of-order payloads.
      return { type: "accepted" };
    }

    return {
      type: "conversation.title",
      conversationId: parsed.data.conversationId,
      title: parsed.data.title,
    };
  }

  return { type: "ignored" };
}

export function protocolFailure(): ChatFailure {
  return {
    kind: "protocol",
    message: "The assistant returned an invalid response. Please try again.",
    reconcile: true,
  };
}

export function classifyChatFailure(options: {
  code?: string;
  error?: unknown;
  streamStarted: boolean;
}): ChatFailure {
  switch (options.code) {
    case "TTFT_TIMEOUT":
    case "IDLE_TIMEOUT":
    case "TOTAL_TIMEOUT":
      return {
        kind: "timeout",
        message: "The assistant response timed out. Please try again.",
        reconcile: true,
      };
    case "FINALIZATION_TIMEOUT":
      return {
        kind: "timeout",
        message:
          "Saving the answer timed out. Check this chat for the answer before sending again.",
        reconcile: true,
      };
    case "OUTPUT_LIMIT":
      return {
        kind: "output-limit",
        message: "The assistant response exceeded the output limit.",
        reconcile: true,
      };
    case "PROVIDER_ERROR":
      return {
        kind: "provider",
        message: "The assistant is temporarily unavailable. Please try again.",
        reconcile: true,
      };
    case "PERSISTENCE_ERROR":
      return {
        kind: "persistence",
        message: "The assistant response could not be saved.",
        reconcile: true,
      };
    case "VALIDATION_ERROR":
      return {
        kind: "validation",
        message:
          "The assistant response could not be verified against the source documents. Please try again.",
        reconcile: true,
      };
    case "conversation_not_found":
      return {
        kind: "not-found",
        message: "This conversation is no longer available.",
        reconcile: options.streamStarted,
      };
    case "INTERNAL_ERROR":
      return {
        kind: "internal",
        message: "Something went wrong while generating the response.",
        reconcile: true,
      };
    case "PROTOCOL_ERROR":
      return protocolFailure();
  }

  if (isBalancedDisabledError(options.error)) {
    return {
      kind: "effort-unavailable",
      message:
        "Balanced mode isn’t available right now. Choose Fast to send your message.",
      reconcile: false,
    };
  }

  if (isApiError(options.error)) {
    if (options.error.status === 400 || options.error.status === 422) {
      return {
        kind: "validation",
        message: "That message could not be sent. Check it and try again.",
        reconcile: false,
      };
    }
    if (options.error.status === 401) {
      return {
        kind: "authentication",
        message: "Your session has expired. Please sign in again.",
        reconcile: false,
      };
    }
    if (options.error.status === 403) {
      return {
        kind: "authorization",
        message: "You do not have access to this conversation.",
        reconcile: false,
      };
    }
    if (options.error.status === 404) {
      return {
        kind: "not-found",
        message: "This conversation is no longer available.",
        reconcile: options.streamStarted,
      };
    }
    if (options.error.status >= 500) {
      return {
        kind: "internal",
        message: "Something went wrong while generating the response.",
        reconcile: true,
      };
    }
  }

  if (options.error instanceof TypeError) {
    return {
      kind: "transport",
      message: "The connection was lost. Check your network and try again.",
      reconcile: true,
    };
  }

  return {
    kind: "unexpected",
    message: "Something went wrong while generating the response.",
    reconcile: true,
  };
}
