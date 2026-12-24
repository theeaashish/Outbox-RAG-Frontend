"use client";

import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  getProjectDocumentSummary,
  listDocuments,
  uploadDocument,
} from "./api";
import { documentKeys } from "./keys";

export function documentListOptions(knowledgeBaseId: string | undefined) {
  return queryOptions({
    queryKey: knowledgeBaseId
      ? documentKeys.list(knowledgeBaseId)
      : documentKeys.all,
    queryFn: ({ signal }) => listDocuments(knowledgeBaseId!, { signal }),
    enabled: Boolean(knowledgeBaseId),
    refetchInterval: (query) => {
      const documents = query.state.data?.results ?? [];
      return documents.some(
        (document) =>
          document.status === "pending" || document.status === "processing"
      )
        ? 2000
        : false;
    },
  });
}

export function useProjectDocumentSummary(projectIds: string[]) {
  const ids = [...projectIds].sort();
  return useQuery({
    queryKey: [...documentKeys.summaries, ids],
    queryFn: ({ signal }) => getProjectDocumentSummary(ids, signal),
    enabled: ids.length > 0,
    // Only visible status badges require live updates.
    refetchInterval: ({ state }) =>
      !state.error &&
      state.data?.recent.some(
        (doc) => doc.status === "pending" || doc.status === "processing"
      )
        ? 2000
        : false,
  });
}

export function useKnowledgeBaseDocuments(knowledgeBaseId: string | undefined) {
  return useQuery(documentListOptions(knowledgeBaseId));
}

export function useUploadDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      knowledgeBaseId,
      file,
    }: {
      knowledgeBaseId: string;
      file: File;
    }) => uploadDocument(knowledgeBaseId, file),
    onSuccess: async (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: documentKeys.summaries });
      await queryClient.invalidateQueries({
        queryKey: documentKeys.list(variables.knowledgeBaseId),
      });
    },
  });
}
