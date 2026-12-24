"use client";

import { RouteErrorView } from "@/components/route-error-view";

export default function PageError({ retry }: { retry: () => void }) {
  return (
    <main className="flex min-h-dvh flex-1 flex-col bg-[#f5f5f4] p-2 sm:p-4 dark:bg-[#0a0a0a]">
      <div className="flex flex-1 flex-col rounded-[14px] border border-black/[0.07] bg-white dark:border-white/[0.07] dark:bg-[#141414]">
        <RouteErrorView
          title="We couldn’t display this page"
          description="An unexpected error interrupted this view. Try again or head back home."
          onRetry={retry}
          homeHref="/"
          homeLabel="Return to Outbox"
        />
      </div>
    </main>
  );
}
