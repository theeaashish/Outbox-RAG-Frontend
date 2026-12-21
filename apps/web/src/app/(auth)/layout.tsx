import type { ReactNode } from "react";
import Link from "next/link";
import { Logo, ThemeToggle } from "@repo/ui";
import { AuthPageGuard } from "./_components/auth-page-guard";
import { AuthShowcase } from "./_components/auth-showcase";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh w-full bg-background-full text-foreground antialiased selection:bg-accent-600 selection:text-white lg:h-dvh lg:grid-cols-2 lg:overflow-hidden dark:selection:bg-accent-500 dark:selection:text-white">
      {/* Left 50%: Auth form column with balanced header and footer */}
      <div className="flex min-h-dvh flex-col justify-between px-6 py-5 sm:px-10 sm:py-6 lg:h-full lg:min-h-0 lg:overflow-y-auto">
        <header className="flex shrink-0 items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg p-1 outline-none transition-colors hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-border-focus-ring dark:hover:bg-zinc-800/60"
            aria-label="Outbox home"
          >
            <Logo />
          </Link>
          <ThemeToggle collapsed />
        </header>

        <main className="my-auto flex w-full flex-col items-center justify-center py-8 lg:py-6">
          <AuthPageGuard>{children}</AuthPageGuard>
        </main>

        <footer className="flex shrink-0 items-center justify-between gap-4 text-xs text-text-tertiary">
          <p>© {new Date().getFullYear()} Outbox</p>
          <div className="flex items-center gap-4">
            <Link
              href="/terms"
              className="rounded-sm outline-none transition-colors hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"
            >
              Terms
            </Link>
            <Link
              href="/privacy"
              className="rounded-sm outline-none transition-colors hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"
            >
              Privacy
            </Link>
          </div>
        </footer>
      </div>

      {/* Right 50%: Inset luminous showcase panel (desktop only so form takes priority on smaller screens) */}
      <div className="relative hidden h-full min-h-0 p-3 lg:block">
        <AuthShowcase />
      </div>
    </div>
  );
}
