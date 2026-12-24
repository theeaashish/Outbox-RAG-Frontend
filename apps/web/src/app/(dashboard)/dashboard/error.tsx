"use client";

import { RouteErrorView } from "@/components/route-error-view";

export default function DashboardError({ retry }: { retry: () => void }) {
  return (
    <RouteErrorView
      title="We couldn’t display this view"
      description="An unexpected error interrupted your workspace. Try again or return to a new chat."
      onRetry={retry}
      homeHref="/dashboard"
      homeLabel="Back to workspace"
    />
  );
}
