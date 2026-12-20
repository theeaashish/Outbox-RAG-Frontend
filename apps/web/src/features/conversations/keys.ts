export const conversationKeys = {
  all: ["conversations"] as const,
  lists: () => [...conversationKeys.all, "list"] as const,
  list: (knowledgeBaseId: string) =>
    [...conversationKeys.lists(), knowledgeBaseId] as const,
  pages: (knowledgeBaseId?: string) =>
    knowledgeBaseId
      ? ([...conversationKeys.all, "pages", knowledgeBaseId] as const)
      : ([...conversationKeys.all, "pages"] as const),
  searches: () => [...conversationKeys.all, "search"] as const,
  search: (term: string, pageSize: number) =>
    [...conversationKeys.searches(), term, pageSize] as const,
  detail: (conversationId: string) =>
    [...conversationKeys.all, "detail", conversationId] as const,
  messages: (conversationId: string) =>
    [...conversationKeys.detail(conversationId), "messages"] as const,
  chatHistory: (conversationId: string) =>
    [...conversationKeys.messages(conversationId), "chat-history"] as const,
};
