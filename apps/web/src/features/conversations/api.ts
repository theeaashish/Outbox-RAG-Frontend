import { apiClient } from "@/lib/api";
import type {
  Conversation,
  ConversationCursorPage,
  FeedbackRating,
  MessageCursorPage,
  MessageFeedbackResponse,
} from "./types";

const V1_CONVERSATIONS_PATH = "/api/v1/conversations";
const V2_KNOWLEDGE_BASES_PATH = "/api/v2/knowledge-bases";
const V2_CONVERSATIONS_PATH = "/api/v2/conversations";
const V2_FEEDBACK_PATH = "/api/v2/messages";

export function createProjectConversation(
  projectId: string,
  options: { signal?: AbortSignal } = {}
): Promise<Conversation> {
  return apiClient.post<Conversation>(
    `/api/v1/projects/${projectId}/conversations`,
    undefined,
    options
  );
}

export function listConversations(
  knowledgeBaseId: string,
  options: {
    signal?: AbortSignal;
    pageSize?: number;
    after?: string | null;
    before?: string | null;
  } = {}
): Promise<ConversationCursorPage> {
  return apiClient.get<ConversationCursorPage>(
    `${V2_KNOWLEDGE_BASES_PATH}/${knowledgeBaseId}/conversations`,
    {
      signal: options.signal,
      params: {
        page_size: options.pageSize,
        after: options.after,
        before: options.before,
      },
    }
  );
}

export function searchConversations(
  term: string,
  options: { pageSize: number; after: string | null; signal: AbortSignal }
): Promise<ConversationCursorPage> {
  return apiClient.get<ConversationCursorPage>(
    `${V2_CONVERSATIONS_PATH}/search`,
    {
      signal: options.signal,
      params: { q: term, page_size: options.pageSize, after: options.after },
    }
  );
}

export function getConversation(
  conversationId: string,
  options: { signal?: AbortSignal } = {}
): Promise<Conversation> {
  return apiClient.get<Conversation>(
    `${V1_CONVERSATIONS_PATH}/${conversationId}`,
    options
  );
}

export function listMessages(
  conversationId: string,
  options: {
    signal?: AbortSignal;
    pageSize?: number;
    after?: string | null;
    before?: string | null;
  } = {}
): Promise<MessageCursorPage> {
  return apiClient.get<MessageCursorPage>(
    `${V2_CONVERSATIONS_PATH}/${conversationId}/messages`,
    {
      signal: options.signal,
      params: {
        page_size: options.pageSize,
        after: options.after,
        before: options.before,
      },
    }
  );
}

export function deleteConversation(
  conversationId: string,
  options: { signal?: AbortSignal } = {}
): Promise<void> {
  return apiClient.delete<void>(
    `${V1_CONVERSATIONS_PATH}/${conversationId}`,
    options
  );
}

export function setMessageFeedback(
  messageId: string,
  rating: FeedbackRating,
  options: { signal?: AbortSignal } = {}
): Promise<MessageFeedbackResponse> {
  return apiClient.put<MessageFeedbackResponse>(
    `${V2_FEEDBACK_PATH}/${messageId}/feedback`,
    { rating },
    options
  );
}

export function deleteMessageFeedback(
  messageId: string,
  options: { signal?: AbortSignal } = {}
): Promise<void> {
  return apiClient.delete<void>(
    `${V2_FEEDBACK_PATH}/${messageId}/feedback`,
    options
  );
}
