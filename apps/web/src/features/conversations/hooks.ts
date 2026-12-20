"use client";

import { updateHistoryFeedback, type ChatHistory } from "./history";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  createProjectConversation,
  deleteConversation,
  deleteMessageFeedback,
  getConversation,
  listConversations,
  listMessages,
  setMessageFeedback,
} from "./api";
import { changeProjectConversations } from "./project-conversation-cache";
import { conversationKeys } from "./keys";
import type { FeedbackRating } from "./types";

export function useConversations(knowledgeBaseId: string | undefined) {
  return useQuery({
    queryKey: knowledgeBaseId
      ? conversationKeys.list(knowledgeBaseId)
      : conversationKeys.lists(),
    queryFn: ({ signal }) => listConversations(knowledgeBaseId!, { signal }),
    enabled: Boolean(knowledgeBaseId),
  });
}

export function useConversation(
  conversationId: string | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: conversationId
      ? conversationKeys.detail(conversationId)
      : conversationKeys.all,
    queryFn: ({ signal }) => getConversation(conversationId!, { signal }),
    enabled: enabled && Boolean(conversationId),
  });
}

export function useConversationMessages(conversationId: string | undefined) {
  return useQuery({
    queryKey: conversationId
      ? conversationKeys.messages(conversationId)
      : conversationKeys.all,
    queryFn: ({ signal }) => listMessages(conversationId!, { signal }),
    enabled: Boolean(conversationId),
  });
}

export function useCreateProjectConversation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (projectId: string) => createProjectConversation(projectId),
    onSuccess: async (conversation) => {
      void queryClient.resetQueries({ queryKey: conversationKeys.searches() });
      changeProjectConversations(queryClient, conversation.knowledge_base_id, {
        created: conversation,
      });
      await queryClient.invalidateQueries({
        queryKey: conversationKeys.list(conversation.knowledge_base_id),
      });
    },
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      conversationId,
    }: {
      conversationId: string;
      knowledgeBaseId: string;
    }) => deleteConversation(conversationId),
    onSuccess: async (_, variables) => {
      void queryClient.resetQueries({ queryKey: conversationKeys.searches() });
      changeProjectConversations(queryClient, variables.knowledgeBaseId, {
        deletedId: variables.conversationId,
      });
      await queryClient.invalidateQueries({
        queryKey: conversationKeys.list(variables.knowledgeBaseId),
      });
    },
  });
}

export function useMessageFeedback(
  conversationId: string | undefined,
  messageId: string
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (rating: FeedbackRating | null) => {
      if (rating === null) {
        await deleteMessageFeedback(messageId);
        return null;
      }
      return setMessageFeedback(messageId, rating);
    },
    onSuccess: (feedback) => {
      if (!conversationId) return;

      queryClient.setQueryData<ChatHistory>(
        conversationKeys.chatHistory(conversationId),
        (history) =>
          history &&
          updateHistoryFeedback(history, messageId, feedback?.rating ?? null)
      );
    },
    onError: () => {
      toast.error("Failed to update feedback. Please try again.");
    },
    onSettled: () => {
      if (conversationId) {
        void queryClient.invalidateQueries({
          queryKey: conversationKeys.messages(conversationId),
          refetchType: "none",
        });
      }
    },
  });
}
