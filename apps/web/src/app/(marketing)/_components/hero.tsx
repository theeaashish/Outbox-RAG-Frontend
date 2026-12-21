import { BoardButtonLink } from "@repo/ui";
import { RiArrowRightLine, RiGithubFill } from "@remixicon/react";
import { HeroBackground } from "./hero-background";
import { LogoStrip } from "./logo-strip";
import { OutboxStage } from "./outbox-stage";

export function Hero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative flex flex-col overflow-x-clip bg-white dark:bg-zinc-950"
    >
      <HeroBackground variant="dither" />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col items-center px-4 pt-24 pb-12 text-center sm:px-6 sm:pt-28 sm:pb-16">
        <h1
          id="hero-heading"
          className="hero-enter-1 mx-auto max-w-3xl text-balance font-medium tracking-[-0.035em] leading-[1.08] text-[clamp(2rem,1.2rem+2.6vw,3.375rem)] text-[#1d1d1f] dark:text-zinc-50"
        >
          <span className="block">Ask your PDFs,</span>
          <span className="block">verify every answer.</span>
        </h1>

        <p className="hero-enter-2 mx-auto mt-5 max-w-[48ch] text-pretty text-[15px] leading-[1.58] font-normal text-[#6e6e73] sm:text-[17px] dark:text-zinc-400">
          Transactional indexing and 768d pgvector, so every citation opens its
          exact passage.
        </p>

        <div className="hero-enter-2 mt-7 flex flex-wrap items-center justify-center gap-2.5">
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

        <div className="hero-enter-3 mt-11 w-full max-w-265 sm:mt-14">
          <OutboxStage />
        </div>

        <div className="hero-enter-4 mt-8 w-full max-w-4xl sm:mt-10">
          <LogoStrip />
        </div>
      </div>
    </section>
  );
}
