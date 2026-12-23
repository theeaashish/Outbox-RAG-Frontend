import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUpRight01Icon, GithubIcon } from "@hugeicons/core-free-icons";
import { Logo } from "@repo/ui";

interface FooterLink {
  label: string;
  href: string;
  external?: boolean;
}

interface FooterGroup {
  heading: string;
  links: readonly FooterLink[];
}

const FOOTER_GROUPS: readonly FooterGroup[] = [
  {
    heading: "Product",
    links: [
      { label: "Cited answers", href: "/#citations" },
      { label: "Use cases", href: "/#use-cases" },
      { label: "Features", href: "/#features" },
      { label: "How it works", href: "/#about" },
      { label: "FAQ", href: "/#faq" },
    ],
  },
  {
    heading: "Developers",
    links: [
      {
        label: "Backend repository",
        href: "https://github.com/theeaashish/Outbox-RAG",
        external: true,
      },
      {
        label: "Frontend repository",
        href: "https://github.com/theeaashish/Outbox-RAG-Frontend",
        external: true,
      },
      {
        label: "Local setup guide",
        href: "https://github.com/theeaashish/Outbox-RAG#8-local-development-setup",
        external: true,
      },
    ],
  },
  {
    heading: "Account",
    links: [
      { label: "Open workspace", href: "/dashboard" },
      { label: "Start building", href: "/register" },
      { label: "Sign in", href: "/login" },
      {
        label: "Star on GitHub",
        href: "https://github.com/theeaashish/Outbox-RAG",
        external: true,
      },
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="border-t border-black/[0.06] bg-[#fafafa] dark:border-white/[0.07] dark:bg-[#0d0d0d]">
      <div className="mx-auto w-full max-w-265 px-4 pt-12 pb-10 sm:px-6 sm:pt-16 sm:pb-12">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))] lg:gap-x-10">
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <Link
              href="/"
              aria-label="Outbox home"
              className="-ml-1 inline-flex items-center rounded-lg p-1 transition-colors hover:bg-black/[0.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 dark:hover:bg-white/[0.06]"
            >
              <Logo />
            </Link>

            <p className="mt-3 max-w-[28ch] text-pretty text-[13.5px] leading-[1.6] text-neutral-500 dark:text-neutral-400">
              Ask questions about your PDFs with transactional PostgreSQL
              indexing and page-level source verification.
            </p>

            <a
              href="https://github.com/theeaashish/Outbox-RAG"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-tactile-outline mt-5 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 dark:text-neutral-100"
            >
              <HugeiconsIcon
                icon={GithubIcon}
                size={14}
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>theeaashish/Outbox-RAG</span>
            </a>
          </div>

          {FOOTER_GROUPS.map((group) => (
            <div key={group.heading} className="min-w-0">
              <h3 className="text-[12.5px] font-medium tracking-[-0.01em] text-neutral-900 dark:text-neutral-100">
                {group.heading}
              </h3>
              <ul className="mt-3.5 flex flex-col gap-2.5">
                {group.links.map((item) => (
                  <li key={item.label}>
                    {item.external ? (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group inline-flex items-center gap-1 rounded-sm py-0.5 text-[13.5px] text-neutral-500 transition-colors hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 dark:text-neutral-400 dark:hover:text-neutral-100"
                      >
                        <span>{item.label}</span>
                        <HugeiconsIcon
                          icon={ArrowUpRight01Icon}
                          size={13}
                          strokeWidth={1.8}
                          className="text-neutral-400 transition-transform duration-150 group-hover:translate-x-px group-hover:-translate-y-px group-hover:text-neutral-900 dark:text-neutral-500 dark:group-hover:text-neutral-100"
                          aria-hidden="true"
                        />
                      </a>
                    ) : (
                      <Link
                        href={item.href}
                        className="inline-block rounded-sm py-0.5 text-[13.5px] text-neutral-500 transition-colors hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 dark:text-neutral-400 dark:hover:text-neutral-100"
                      >
                        {item.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-black/[0.06] pt-6 text-xs text-neutral-500 sm:mt-14 sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.07] dark:text-neutral-500">
          <p>Outbox · MIT Open Source</p>
          <p>FastAPI · PostgreSQL · pgvector · Celery · Gemini</p>
        </div>
      </div>
    </footer>
  );
}
