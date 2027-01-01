import { z } from "zod";

export const BALANCED_PROGRESS_EVENT_NAME = "internal.balanced.progress";
export const BALANCED_STEP_NAMES = [
  "planning",
  "retrieving",
  "refining",
  "synthesizing",
] as const;
export const SEARCH_TOOL_NAME = "search_sources";

export const MAX_PROGRESS_ID_LENGTH = 128;
export const MAX_PROGRESS_DELTA_LENGTH = 8_192;
export const MAX_TOOL_RESULT_LENGTH = 8_192;
export const MAX_RESULT_DOCUMENTS = 5;
export const MAX_DOCUMENT_NAME_LENGTH = 200;

const idSchema = z.string().min(1).max(MAX_PROGRESS_ID_LENGTH);
const deltaSchema = z.string().max(MAX_PROGRESS_DELTA_LENGTH);
const stepNameSchema = z.enum(BALANCED_STEP_NAMES);

const PROGRESS_FAMILY_PREFIXES = [
  "STEP_",
  "REASONING_",
  "TOOL_",
  "THINKING_",
  "ACTIVITY_",
] as const;

const searchOutcomeInputSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("ok"),
    matches: z.number().int().nonnegative(),
    documents: z.array(z.string()),
  }),
  z.object({
    status: z.literal("error"),
    code: z.literal("search_unavailable"),
  }),
]);

const searchOutcomeSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("ok"),
    matches: z.number().int().nonnegative(),
    documents: z
      .array(z.string().min(1).max(MAX_DOCUMENT_NAME_LENGTH))
      .max(MAX_RESULT_DOCUMENTS),
  }),
  z.object({
    status: z.literal("error"),
    code: z.literal("search_unavailable"),
  }),
]);

const sharedEventSchemas = [
  z.object({ type: z.literal("STEP_STARTED"), stepName: stepNameSchema }),
  z.object({ type: z.literal("STEP_FINISHED"), stepName: stepNameSchema }),
  z.object({ type: z.literal("REASONING_START"), messageId: idSchema }),
  z.object({ type: z.literal("REASONING_END"), messageId: idSchema }),
  z.object({
    type: z.literal("REASONING_MESSAGE_START"),
    messageId: idSchema,
    role: z.literal("reasoning"),
  }),
  z.object({
    type: z.literal("REASONING_MESSAGE_CONTENT"),
    messageId: idSchema,
    delta: deltaSchema,
  }),
  z.object({ type: z.literal("REASONING_MESSAGE_END"), messageId: idSchema }),
  z.object({
    type: z.literal("TOOL_CALL_START"),
    toolCallId: idSchema,
    toolCallName: z.literal(SEARCH_TOOL_NAME),
    parentMessageId: idSchema.optional(),
  }),
  z.object({
    type: z.literal("TOOL_CALL_ARGS"),
    toolCallId: idSchema,
    delta: deltaSchema,
  }),
  z.object({ type: z.literal("TOOL_CALL_END"), toolCallId: idSchema }),
] as const;

const wireNonResultEventSchema = z.discriminatedUnion("type", [
  ...sharedEventSchemas,
]);

const rawToolCallResultSchema = z.object({
  type: z.literal("TOOL_CALL_RESULT"),
  messageId: idSchema,
  toolCallId: idSchema,
  role: z.literal("tool"),
  content: z.string().max(MAX_TOOL_RESULT_LENGTH),
});

const decodedToolCallResultSchema = z.object({
  type: z.literal("TOOL_CALL_RESULT"),
  messageId: idSchema,
  toolCallId: idSchema,
  role: z.literal("tool"),
  outcome: searchOutcomeSchema,
});

export const balancedProgressEventSchema = z.discriminatedUnion("type", [
  ...sharedEventSchemas,
  decodedToolCallResultSchema,
]);

export const balancedProgressCustomPayloadSchema = z.strictObject({
  runId: idSchema,
  event: balancedProgressEventSchema,
});

export type BalancedStepName = (typeof BALANCED_STEP_NAMES)[number];
export type SearchToolOutcome = z.infer<typeof searchOutcomeSchema>;
export type BalancedProgressEvent = z.infer<typeof balancedProgressEventSchema>;
export type BalancedProgressCustomPayload = z.infer<
  typeof balancedProgressCustomPayloadSchema
>;

export function isInterceptedProgressChunkType(type: string): boolean {
  return PROGRESS_FAMILY_PREFIXES.some((prefix) => type.startsWith(prefix));
}

function parseSearchToolOutcome(content: string): SearchToolOutcome | null {
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    return null;
  }

  const parsed = searchOutcomeInputSchema.safeParse(raw);
  if (!parsed.success) return null;

  if (parsed.data.status === "error") {
    return { status: "error", code: "search_unavailable" };
  }

  const documents: string[] = [];
  const seen = new Set<string>();
  for (const name of parsed.data.documents) {
    const trimmed = name.trim().slice(0, MAX_DOCUMENT_NAME_LENGTH);
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    documents.push(trimmed);
    if (documents.length >= MAX_RESULT_DOCUMENTS) break;
  }

  return {
    status: "ok",
    matches: parsed.data.matches,
    documents,
  };
}

export function decodeProgressEvent(
  chunk: unknown
): BalancedProgressEvent | null {
  if (typeof chunk !== "object" || chunk === null || !("type" in chunk)) {
    return null;
  }

  if (chunk.type === "TOOL_CALL_RESULT") {
    const parsed = rawToolCallResultSchema.safeParse(chunk);
    if (!parsed.success) return null;
    const outcome = parseSearchToolOutcome(parsed.data.content);
    if (!outcome) return null;
    return {
      type: "TOOL_CALL_RESULT",
      messageId: parsed.data.messageId,
      toolCallId: parsed.data.toolCallId,
      role: "tool",
      outcome,
    };
  }

  // Zod strips unknown wire properties (timestamps, rawEvent, metadata, toolName).
  const parsed = wireNonResultEventSchema.safeParse(chunk);
  if (!parsed.success) return null;

  if (
    parsed.data.type === "TOOL_CALL_START" &&
    parsed.data.parentMessageId === undefined
  ) {
    return {
      type: "TOOL_CALL_START",
      toolCallId: parsed.data.toolCallId,
      toolCallName: SEARCH_TOOL_NAME,
    };
  }

  return parsed.data;
}

export function parseBalancedProgressCustomEvent(
  eventType: string,
  data: unknown
): BalancedProgressCustomPayload | null {
  if (eventType !== BALANCED_PROGRESS_EVENT_NAME) return null;
  const parsed = balancedProgressCustomPayloadSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}
