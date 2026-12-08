import { BoardButtonLink } from "@repo/ui";
import { RiArrowRightLine, RiGithubFill } from "@remixicon/react";

export function ClosingCta() {
  return (
    <section
      aria-labelledby="closing-cta-heading"
      className="bg-white pt-6 pb-16 sm:pt-8 sm:pb-24 dark:bg-zinc-950"
    >
      <div className="mx-auto w-full max-w-265 px-4 sm:px-6">
        <div className="rounded-3xl bg-[#f5f5f7] px-6 py-14 text-center ring-1 ring-black/5.5 sm:px-12 sm:py-20 dark:bg-[#14161b] dark:ring-white/8">
          <h2
            id="closing-cta-heading"
            className="mx-auto max-w-xl text-balance font-medium tracking-[-0.03em] leading-[1.12] text-[clamp(1.625rem,1.1rem+1.8vw,2.375rem)] text-[#1d1d1f] dark:text-zinc-50"
          >
            Ask your first PDF in minutes.
          </h2>
          <p className="mx-auto mt-3.5 max-w-[46ch] text-pretty text-[15px] leading-[1.58] text-[#6e6e73] sm:text-[16.5px] dark:text-zinc-400">
            Create a project workspace, upload a document, and verify every
            streamed answer at its source.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            <BoardButtonLink
              href="/register"
              variant="primary"
              size="medium"
              trailingIcon={RiArrowRightLine}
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
              leadingIcon={RiGithubFill}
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
