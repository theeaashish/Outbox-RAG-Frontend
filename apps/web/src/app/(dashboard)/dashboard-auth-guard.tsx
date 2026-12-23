"use client";

import { useEffect, useState, type ReactNode } from "react";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { BoardButton } from "@repo/ui";
import { AuthQueryClientContext, useCurrentUser } from "@/features/auth";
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

export function DashboardAuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const auth = useCurrentUser();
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

  if (auth.isError) {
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

  if (
    auth.isUnknown ||
    !auth.isFetchedAfterMount ||
    (auth.isAnonymous && auth.isFetching)
  ) {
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
        {children}
      </AuthenticatedWorkspace>
    );
  }

  return null;
}
