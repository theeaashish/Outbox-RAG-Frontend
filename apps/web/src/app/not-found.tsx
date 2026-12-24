import Link from "next/link";
import { Button, LogoIcon } from "@repo/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-1 flex-col bg-[#f5f5f4] p-2 sm:p-4 dark:bg-[#0a0a0a]">
      <div className="flex flex-1 flex-col items-center justify-center rounded-[14px] border border-black/[0.07] bg-white px-6 py-16 text-center dark:border-white/[0.07] dark:bg-[#141414]">
        <LogoIcon className="size-8 shrink-0" aria-hidden="true" />
        <h1 className="mt-4 text-[20px] font-medium tracking-[-0.025em] text-balance text-neutral-900 dark:text-neutral-100">
          Page not found
        </h1>
        <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-pretty text-neutral-500 dark:text-neutral-400">
          This link may be outdated or the page no longer exists.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Button
            nativeButton={false}
            size="lg"
            render={<Link href="/" />}
            className="h-[30px] rounded-lg px-3 text-[13px]"
          >
            Return to Outbox
          </Button>
          <Button
            nativeButton={false}
            variant="outline"
            size="lg"
            render={<Link href="/dashboard" />}
            className="h-[30px] rounded-lg px-3 text-[13px]"
          >
            Open dashboard
          </Button>
        </div>
      </div>
    </main>
  );
}
