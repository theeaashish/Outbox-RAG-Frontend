"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@repo/ui";
import { useCurrentUser } from "@/features/auth/hooks";

export function AuthPageGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const auth = useCurrentUser();
  const shouldRedirect =
    auth.isFetchedAfterMount && auth.isAuthenticated && !auth.isError;

  useEffect(() => {
    if (shouldRedirect) router.replace("/dashboard");
  }, [router, shouldRedirect]);

  if (auth.isError) {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <p role="alert" className="text-sm text-text-secondary">
          Couldn’t check your session.
        </p>
        <Button variant="outline" onClick={() => void auth.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  if (!auth.isFetchedAfterMount || !auth.isAnonymous) {
    return (
      <p role="status" className="text-sm text-text-secondary">
        {shouldRedirect ? "Opening dashboard…" : "Checking your session…"}
      </p>
    );
  }

  return children;
}
