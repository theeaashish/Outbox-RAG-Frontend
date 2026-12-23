import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight02Icon, GithubIcon } from "@hugeicons/core-free-icons";
import { BoardButtonLink } from "@repo/ui";

const CtaArrowIcon = ({ className }: { className?: string }) => (
  <HugeiconsIcon
    icon={ArrowRight02Icon}
    size={16}
    strokeWidth={1.9}
    className={className}
    aria-hidden
  />
);

const CtaGithubIcon = ({ className }: { className?: string }) => (
  <HugeiconsIcon
    icon={GithubIcon}
    size={16}
    strokeWidth={1.75}
    className={className}
    aria-hidden
  />
);

export function ClosingCta() {
  return (
    <section
      aria-labelledby="closing-cta-heading"
      className="bg-white pt-6 pb-16 sm:pt-8 sm:pb-24 dark:bg-[#0a0a0a]"
    >
      <div className="mx-auto w-full max-w-265 px-4 sm:px-6">
        <div className="rounded-[24px] border border-black/[0.06] bg-[#f5f5f4] px-6 py-14 text-center sm:px-12 sm:py-20 dark:border-white/[0.07] dark:bg-[#141414]">
          <h2
            id="closing-cta-heading"
            className="mx-auto max-w-xl text-balance font-medium tracking-[-0.03em] leading-[1.12] text-[clamp(1.625rem,1.1rem+1.8vw,2.375rem)] text-neutral-900 dark:text-neutral-50"
          >
            Ask your first PDF in minutes.
          </h2>
          <p className="mx-auto mt-3.5 max-w-[46ch] text-pretty text-[15px] leading-[1.58] text-neutral-500 sm:text-[16.5px] dark:text-neutral-400">
            Create a project workspace, upload a document, and verify every
            streamed answer at its source.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            <BoardButtonLink
              href="/register"
              variant="primary"
              size="medium"
              trailingIcon={CtaArrowIcon}
              className="h-9.5 px-3.5 sm:h-9"
            >
              Start building
            </BoardButtonLink>
            <BoardButtonLink
              href="https://github.com/theeaashish/Outbox-RAG"
              target="_blank"
              rel="noopener noreferrer"
              variant="secondary"
              size="medium"
              leadingIcon={CtaGithubIcon}
              className="h-9.5 px-3.5 sm:h-9"
            >
              Star on GitHub
            </BoardButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
