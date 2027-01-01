import { fetchServerSentEvents } from "@tanstack/ai-client";
import { ApiError, apiClient, getErrorMessage, isApiError } from "@/lib/api";
import {
  BALANCED_PROGRESS_EVENT_NAME,
  decodeProgressEvent,
  isInterceptedProgressChunkType,
} from "./ag-ui-progress";
import {
  isBalancedMetadataValue,
  type ChatStreamChunk,
} from "./ag-ui-protocol";

const AG_UI_PROTOCOL_VERSION = "1.0";
const V2_CHAT_PATH = "/api/v2/conversations";

function getErrorCode(data: unknown): string | undefined {
  if (typeof data !== "object" || data === null) return undefined;

  if ("code" in data && typeof data.code === "string") return data.code;
  const error = "error" in data ? data.error : null;
  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code;
  }
  return undefined;
}

const chatFetch: typeof globalThis.fetch = async (input, init) => {
  // TanStack merges its body option into forwardedProps. The version belongs
  // on the run envelope, and bodyless reconnects must stay bodyless.
  if (init?.method === "POST" && typeof init.body === "string") {
    const run = JSON.parse(init.body);
    if (run.protocolVersion == null) {
      run.protocolVersion = AG_UI_PROTOCOL_VERSION;
      init = { ...init, body: JSON.stringify(run) };
    }
  }
  const response = await fetch(input, init);
  if (response.ok) return response;

  let data: unknown;

  try {
    data = response.headers.get("content-type")?.includes("application/json")
      ? await response.json()
      : await response.text();
  } catch {
    data = null;
  }

  const code = getErrorCode(data);
  throw new ApiError({
    message:
      getErrorMessage(data) ??
      `HTTP error ${response.status}: ${response.statusText}`,
    status: response.status,
    statusText: response.statusText,
    data,
    ...(code ? { code } : {}),
  });
};

function streamProtocolError(message: string): ChatStreamChunk {
  return {
    type: "RUN_ERROR",
    code: "PROTOCOL_ERROR",
    message,
  } as ChatStreamChunk;
}

export function createAgUiChatConnection(conversationId: string) {
  const connection = fetchServerSentEvents(
    apiClient.buildUrl(`${V2_CHAT_PATH}/${conversationId}/messages/stream`),
    {
      credentials: "include",
      fetchClient: chatFetch,
      headers: { Accept: "text/event-stream" },
    }
  );

  // ChatClient treats a clean EOF as success. Reject a missing terminal event
  // here, before it can synthesize RUN_FINISHED for a truncated response.
  // Also isolate Balanced progress behind a private CUSTOM event so transient
  // reasoning and tool chunks never enter TanStack messages.
  return {
    ...connection,
    async *connect(messages, data, signal, context) {
      let receivedTerminal = false;
      let runId: string | undefined;
      let progress: "pending" | "enabled" | "disabled" = "pending";

      const stream = connection.connect(messages, data, signal, context);
      try {
        for await (const chunk of stream) {
          if (chunk.type === "RUN_ERROR") {
            // The server can report a save failure after an apparent success.
            receivedTerminal = true;
            yield chunk;
            continue;
          }
          if (receivedTerminal) continue;

          if (chunk.type === "RUN_STARTED") {
            if (
              runId ||
              chunk.threadId !== conversationId ||
              typeof chunk.runId !== "string" ||
              !chunk.runId ||
              (context?.runId && chunk.runId !== context.runId)
            ) {
              yield streamProtocolError("Unexpected chat run");
              return;
            }
            runId = chunk.runId;
          } else if (chunk.type === "RUN_FINISHED") {
            receivedTerminal = true;
          } else if (chunk.type === "CUSTOM") {
            if (chunk.name === BALANCED_PROGRESS_EVENT_NAME) continue;
            if (chunk.name === "metadata") {
              progress =
                runId &&
                progress === "pending" &&
                isBalancedMetadataValue(chunk.value, conversationId)
                  ? "enabled"
                  : "disabled";
            } else if (
              progress === "pending" &&
              (chunk.name === "citations" || chunk.name === "sources.final")
            ) {
              progress = "disabled";
            }
          } else if (isInterceptedProgressChunkType(chunk.type)) {
            if (!runId || progress !== "enabled") continue;
            const event = decodeProgressEvent(chunk);
            if (event) {
              yield {
                type: "CUSTOM",
                name: BALANCED_PROGRESS_EVENT_NAME,
                value: { runId, event },
              } as Extract<ChatStreamChunk, { type: "CUSTOM" }>;
            }
            continue;
          } else if (
            progress === "pending" &&
            chunk.type.startsWith("TEXT_MESSAGE_")
          ) {
            progress = "disabled";
          }

          yield chunk;
        }
      } catch (error) {
        // TanStack wraps fetch failures. Preserve the HTTP status for the composer.
        if (error instanceof Error && isApiError(error.cause))
          throw error.cause;
        throw error;
      }
      if (!receivedTerminal && !signal?.aborted) {
        // Yield in order. Throwing lets sendMessage settle before queued chunks drain.
        yield streamProtocolError(
          "Chat stream closed without a terminal event"
        );
      }
    },
  } satisfies typeof connection;
}
