import Link from "next/link";
import { Logo } from "@repo/ui";
import { RiArrowRightUpLine, RiGithubFill } from "@remixicon/react";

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
    <footer className="border-t border-black/6 bg-[#fafafa] dark:border-white/8 dark:bg-[#0c0e12]">
      <div className="mx-auto w-full max-w-265 px-4 pt-12 pb-10 sm:px-6 sm:pt-16 sm:pb-12">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))] lg:gap-x-10">
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <Link
              href="/"
              aria-label="Outbox home"
              className="inline-flex items-center rounded-lg p-1 -ml-1 transition-colors hover:bg-black/4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 dark:hover:bg-white/6"
            >
              <Logo />
            </Link>

            <p className="mt-3 max-w-[28ch] text-pretty text-[13.5px] leading-[1.6] text-[#6e6e73] dark:text-zinc-400">
              Ask questions about your PDFs with transactional PostgreSQL
              indexing and page-level source verification.
            </p>

            <a
              href="https://github.com/theeaashish/Outbox-RAG"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-black/8 bg-white px-2.5 py-1.5 text-xs font-medium text-[#1d1d1f] shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-colors hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <RiGithubFill className="size-3.5 shrink-0" aria-hidden="true" />
              <span>theeaashish/Outbox-RAG</span>
            </a>
          </div>

          {FOOTER_GROUPS.map((group) => (
            <div key={group.heading} className="min-w-0">
              <h3 className="text-[12.5px] font-semibold tracking-[-0.01em] text-[#1d1d1f] dark:text-zinc-100">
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
                        className="group inline-flex items-center gap-1 rounded-sm py-0.5 text-[13.5px] text-[#6e6e73] transition-colors hover:text-[#1d1d1f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 dark:text-zinc-400 dark:hover:text-zinc-100"
                      >
                        <span>{item.label}</span>
                        <RiArrowRightUpLine
                          className="size-3.5 text-zinc-400 transition-transform duration-150 group-hover:translate-x-px group-hover:-translate-y-px group-hover:text-[#1d1d1f] dark:text-zinc-500 dark:group-hover:text-zinc-100"
                          aria-hidden="true"
                        />
                      </a>
                    ) : (
                      <Link
                        href={item.href}
                        className="inline-block rounded-sm py-0.5 text-[13.5px] text-[#6e6e73] transition-colors hover:text-[#1d1d1f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 dark:text-zinc-400 dark:hover:text-zinc-100"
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

        <div className="mt-12 flex flex-col gap-2 border-t border-black/6 pt-6 text-xs text-[#6e6e73] sm:mt-14 sm:flex-row sm:items-center sm:justify-between dark:border-white/8 dark:text-zinc-500">
          <p>Outbox · MIT Open Source</p>
          <p>FastAPI · PostgreSQL · pgvector · Celery · Gemini</p>
        </div>
      </div>
    </footer>
  );
}
