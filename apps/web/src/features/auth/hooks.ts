"use client";

import { createContext, useContext } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { getCurrentUser, login, logout, logoutAll, register } from "./api";
import { authKeys } from "./keys";
import type { User, AuthStatus, LoginInput, RegisterInput } from "./types";

export const WorkspaceUserContext = createContext<User | null>(null);

export const AuthQueryClientContext = createContext<QueryClient | undefined>(
  undefined
);

function useAuthQueryClient() {
  return useQueryClient(useContext(AuthQueryClientContext));
}

/**
 * On-demand hook to retrieve the current user and authentication status.
 *
 * 3-state auth model:
 * - isUnknown: boolean (pending / undefined)
 * - isAnonymous: boolean (null)
 * - isAuthenticated: boolean (User object present)
 */
export function useCurrentUser(initialUser?: User) {
  const queryClient = useAuthQueryClient();
  const query = useQuery(
    {
      queryKey: authKeys.currentUser(),
      queryFn: ({ signal }) => getCurrentUser({ signal }),
      initialData: initialUser,
      refetchOnMount: (query) =>
        !initialUser || query.state.data !== initialUser,
      staleTime: 0,
      refetchOnWindowFocus: true,
    },
    queryClient
  );

  const isUnknown = query.isPending || query.data === undefined;
  const isAnonymous = query.data === null;
  const isAuthenticated = Boolean(query.data);

  const status: AuthStatus = isUnknown
    ? "unknown"
    : isAuthenticated
      ? "authenticated"
      : "anonymous";

  return {
    isError: query.isError,
    error: query.error,
    isFetchedAfterMount: query.isFetchedAfterMount,
    isFetching: query.isFetching,
    refetch: query.refetch,
    user: query.data ?? null,
    status,
    isUnknown,
    isAnonymous,
    isAuthenticated,
  };
}

export function useLogin() {
  return useMutation({
    mutationFn: (input: LoginInput) => login(input),
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: (input: RegisterInput) => register(input),
  });
}

export function useLogout() {
  const queryClient = useAuthQueryClient();

  return useMutation({
    mutationFn: () => logout(),
    onSuccess: async () => {
      const queryKey = authKeys.currentUser();
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, null);
    },
  });
}

export function useLogoutAll() {
  const queryClient = useAuthQueryClient();

  return useMutation({
    mutationFn: () => logoutAll(),
    onSuccess: async () => {
      const queryKey = authKeys.currentUser();
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, null);
    },
  });
}
