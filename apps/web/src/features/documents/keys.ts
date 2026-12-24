export const documentKeys = {
  all: ["documents"] as const,
  summaries: ["documents", "summary"] as const,
  list: (knowledgeBaseId: string) =>
    [...documentKeys.all, "list", knowledgeBaseId] as const,
};
