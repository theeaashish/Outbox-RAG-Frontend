"use client";

import { useEffect, useState, type ReactNode } from "react";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { BoardButton } from "@repo/ui";
import {
  AuthQueryClientContext,
  WorkspaceUserContext,
  useCurrentUser,
  type User,
} from "@/features/auth";
import { isApiError } from "@/lib/api";
import { createQueryClient } from "@/lib/query";

function AuthenticatedWorkspace({ children }: { children: ReactNode }) {
  const authQueryClient = useQueryClient();
  const [workspaceQueryClient] = useState(createQueryClient);

  useEffect(() => () => workspaceQueryClient.clear(), [workspaceQueryClient]);

  return (
    <AuthQueryClientContext value={authQueryClient}>
      <QueryClientProvider client={workspaceQueryClient}>
        {children}
      </QueryClientProvider>
    </AuthQueryClientContext>
  );
}

export function DashboardAuthGuard({
  children,
  initialUser,
}: {
  children: ReactNode;
  initialUser?: User;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const auth = useCurrentUser(initialUser);
  const verified = auth.isFetchedAfterMount || auth.user === initialUser;
  const shouldRedirect =
    auth.isFetchedAfterMount &&
    auth.isAnonymous &&
    !auth.isFetching &&
    !auth.isError;

  useEffect(() => {
    if (shouldRedirect) {
      router.replace(`/login?from=${encodeURIComponent(pathname)}`);
    }
  }, [shouldRedirect, pathname, router]);

  // Only retain a workspace that was verified during this mount. A cached
  // user from an earlier visit must never unlock the dashboard on failure.
  const [verifiedId, setVerifiedId] = useState<string | null>(null);
  const userId = auth.user?.id ?? null;
  const transient =
    !isApiError(auth.error) ||
    auth.error.status >= 500 ||
    auth.error.status === 429;
  const retain = transient && verifiedId !== null && verifiedId === userId;
  const nextId = verified && (!auth.isError || retain) ? userId : null;
  if (verifiedId !== nextId) setVerifiedId(nextId);

  if (auth.isError && !retain) {
    return (
      <div className="dashboard-surface flex h-screen flex-col items-center justify-center gap-3 bg-[#f5f5f4] p-4 text-center dark:bg-[#0a0a0a]">
        <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
          Failed to load workspace
        </p>
        <p className="max-w-md text-xs text-neutral-500 dark:text-neutral-400">
          {auth.error instanceof Error
            ? auth.error.message
            : "An error occurred while verifying your session."}
        </p>
        <BoardButton
          variant="secondary"
          size="small"
          onClick={() => void auth.refetch()}
        >
          Retry
        </BoardButton>
      </div>
    );
  }

  if (auth.isUnknown || !verified || (auth.isAnonymous && auth.isFetching)) {
    return (
      <div className="dashboard-surface flex h-screen items-center justify-center bg-[#f5f5f4] text-[13px] text-neutral-500 dark:bg-[#0a0a0a] dark:text-neutral-400">
        Loading workspace…
      </div>
    );
  }

  if (auth.isAnonymous) {
    return (
      <div className="dashboard-surface flex h-screen items-center justify-center bg-[#f5f5f4] text-[13px] text-neutral-500 dark:bg-[#0a0a0a] dark:text-neutral-400">
        Redirecting to login…
      </div>
    );
  }

  if (auth.user?.id) {
    return (
      <AuthenticatedWorkspace key={auth.user.id}>
        <WorkspaceUserContext value={auth.user}>
          {children}
        </WorkspaceUserContext>
      </AuthenticatedWorkspace>
    );
  }

  return null;
}
