import type { UIMessage } from "@tanstack/ai-react";
import type { Message } from "@/features/conversations/types";
import type {
  ChatMessage,
  ChatModelInfo,
  ChatModelOption,
  ChatSource,
} from "./types";

const PROVIDER_LABELS: Record<string, string> = {
  groq: "Groq",
  gemini: "Google Gemini",
  openai: "OpenAI",
};

const MODEL_DISPLAY_NAMES: Record<string, string> = {
  "openai/gpt-oss-120b": "GPT-OSS 120B",
  "gpt-oss-120b": "GPT-OSS 120B",
  "gemini-3.5-flash-lite": "Gemini 3.5 Flash Lite",
};

const UPPERCASE_TOKENS = new Set(["gpt", "oss", "llm", "ai"]);

/** Format raw API model identifiers (e.g. `openai/gpt-oss-120b`) into clean UI names. */
export function formatModelDisplayName(rawName: string): string {
  const trimmed = rawName.trim();
  const slug = trimmed.split("/").pop()?.trim() ?? trimmed;

  const known =
    MODEL_DISPLAY_NAMES[trimmed.toLowerCase()] ??
    MODEL_DISPLAY_NAMES[slug.toLowerCase()];
  if (known) return known;

  // Preserve already human-formatted names that contain spaces and no hyphens.
  if (slug.includes(" ") && !slug.includes("-")) {
    return slug;
  }

  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => {
      const lower = part.toLowerCase();
      if (UPPERCASE_TOKENS.has(lower)) return lower.toUpperCase();
      if (/^\d+(\.\d+)?[bm]$/i.test(part)) return part.toUpperCase();
      if (/^\d/.test(part)) return part;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

export function formatChatModelOption(m: ChatModelInfo): ChatModelOption {
  const providerKey = m.provider?.toLowerCase() ?? "";
  const providerLabel =
    PROVIDER_LABELS[providerKey] ??
    (m.provider
      ? m.provider.charAt(0).toUpperCase() + m.provider.slice(1)
      : undefined);

  // If the backend name is formatted as "Provider (model)", extract the model part
  // for a clean label and use the provider label as description to avoid
  // "Groq (openai/...) / Groq" redundancy.
  const parenMatch = m.name.match(/^(.+?)\s*\((.+)\)$/);
  const rawModel = parenMatch?.[2] || m.name;
  const displayName = formatModelDisplayName(rawModel);

  return {
    id: m.id,
    label: displayName,
    shortLabel: displayName,
    description: providerLabel,
  };
}

const NO_SOURCES: ChatSource[] = [];

export function mapBackendMessagesToUiMessages(
  messages: readonly Message[]
): UIMessage[] {
  return messages.map((message) => ({
    id: message.id,
    role: message.role,
    parts: [{ type: "text", content: message.content }],
    createdAt: new Date(message.created_at),
  }));
}

export function mapUiMessagesToChatMessages(
  messages: readonly UIMessage[],
  conversationId: string,
  {
    committedMessageIds,
    savedMessages,
    activeAssistantId,
    activeSources,
    suppressEmptyPlaceholder = false,
  }: {
    savedMessages: ReadonlyMap<string, ChatMessage>;
    committedMessageIds?: ReadonlySet<string>;
    activeAssistantId: string | null;
    activeSources: ChatSource[];
    suppressEmptyPlaceholder?: boolean;
  }
): ChatMessage[] {
  const isProvisionalAssistant = (message: UIMessage) =>
    message.role === "assistant" &&
    committedMessageIds !== undefined &&
    !committedMessageIds.has(message.id);
  const currentAssistantId =
    activeAssistantId ?? messages.find(isProvisionalAssistant)?.id;

  return messages.flatMap((message) => {
    // Reuse canonical history across token updates. Live messages, including
    // the provisional assistant during reconciliation, still use their parts.
    const saved = savedMessages.get(message.id);
    if (saved && !isProvisionalAssistant(message)) {
      return saved.role === "assistant" && !saved.content ? [] : [saved];
    }
    const content = message.parts
      .filter((part) => part.type === "text")
      .map((part) => part.content)
      .join("");

    const isStreaming = isProvisionalAssistant(message);

    // TanStack creates an empty runtime assistant before tokens arrive.
    // Only the current assistant placeholder should render typing dots, unless
    // suppressed while Balanced Thoughts are visible or a run is stopping/failed.
    if (
      message.role === "assistant" &&
      content.length === 0 &&
      (suppressEmptyPlaceholder ||
        !isStreaming ||
        message.id !== currentAssistantId)
    ) {
      return [];
    }

    return [
      {
        id: message.id,
        role: message.role,
        content,
        createdAt: (message.createdAt ?? new Date()).toISOString(),
        status: isStreaming ? ("streaming" as const) : ("complete" as const),
        conversationId,
        sources:
          isStreaming && message.id === currentAssistantId
            ? activeSources
            : NO_SOURCES,
      },
    ];
  });
}

export function mapSavedMessage(
  message: Message,
  conversationId: string
): ChatMessage {
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    createdAt: message.created_at,
    conversationId,
    status: "complete",
    sources: message.sources,
    feedback: message.feedback,
  };
}

// The cache can move a prefix into older history one render before the live
// client settles. Only search the small live window for that shared boundary.
export function messagesAfterHistory(
  recent: ChatMessage[],
  older: readonly { id: string }[]
): ChatMessage[] {
  const boundary = older.at(-1);
  if (!boundary) return recent;
  const index = recent.findIndex((message) => message.id === boundary.id);
  return index < 0 ? recent : recent.slice(index + 1);
}
