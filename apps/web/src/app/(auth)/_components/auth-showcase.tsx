"use client";

import { useEffect, useRef, useState } from "react";
import {
  RiPauseMiniFill,
  RiPlayMiniFill,
  RiShieldCheckLine,
} from "@remixicon/react";
import { LogoIcon, useThemeMode } from "@repo/ui";
import { useReducedMotion } from "@/components/stageshow-kit";
import "./auth-showcase.css";

/** 8x8 Bayer ordered-dithering threshold matrix normalized to [0, 1). */
const BAYER_8 = [
  0, 48, 12, 60, 3, 51, 15, 63, 32, 16, 44, 28, 35, 19, 47, 31, 8, 56, 4, 52,
  11, 59, 7, 55, 40, 24, 36, 20, 43, 27, 39, 23, 2, 50, 14, 62, 1, 49, 13, 61,
  34, 18, 46, 30, 33, 17, 45, 29, 10, 58, 6, 54, 9, 57, 5, 53, 42, 26, 38, 22,
  41, 25, 37, 21,
].map((v) => (v + 0.5) / 64);

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * Matching 8x8 Bayer-dithered cobalt field behind the AuthShowcase pipeline.
 * Uses the same crisp editorial halftone language as the landing hero.
 */
function AuthDitherBackdrop({
  paused,
  reducedMotion,
}: {
  paused: boolean;
  reducedMotion: boolean;
}) {
  const theme = useThemeMode();
  const isDark = theme === "dark";
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const host = canvas.parentElement;
    if (!host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cell = 3;
    let gw = 0;
    let gh = 0;
    let img: ImageData | null = null;

    const palette: [number, number, number][] = isDark
      ? [
          [24, 25, 31], // matte obsidian panel ground
          [22, 28, 46], // subtle midnight slate
          [26, 46, 98], // deep sapphire
          [32, 72, 172], // calm royal blue
          [54, 112, 238], // electric cobalt highlight
        ]
      : [
          [14, 48, 176], // deep sapphire base
          [24, 72, 224], // rich Outbox royal blue
          [42, 102, 252], // vibrant cobalt
          [82, 144, 255], // bright azure
          [156, 200, 255], // luminous sky crest
        ];

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      gw = Math.max(1, Math.ceil(w / cell));
      gh = Math.max(1, Math.ceil(h / cell));
      canvas.width = gw;
      canvas.height = gh;
      img = ctx.createImageData(gw, gh);
    };

    const render = (t: number) => {
      if (!img || !gw || !gh) return;
      const data = img.data;
      const last = palette.length - 1;
      const invW = 1 / gw;
      const invH = 1 / gh;

      for (let y = 0; y < gh; y++) {
        const ny = y * invH;
        const by = (y & 7) << 3;
        for (let x = 0; x < gw; x++) {
          const nx = x * invW;
          const cx = nx - 0.5;

          // Diagonal sweeping optical wave framing the 3-stage pipeline
          const ridge =
            0.34 -
            0.18 * (cx * cx * 2.4) +
            0.06 * Math.sin(nx * 5.0 + t * 0.45) +
            0.035 * Math.cos(nx * 8.6 - t * 0.3 + ny * 2.0);

          const fold =
            0.5 +
            0.5 *
              Math.sin(
                nx * 6.2 - ny * 4.4 + t * 0.35 + Math.cos(nx * 3.1 + t * 0.2)
              );

          let v: number;
          if (isDark) {
            // Focused blue aura behind the pipeline cards, calm matte edges & bottom
            const dx = cx * 1.6;
            const dy = (ny - 0.34) * 2.25;
            const aura = Math.exp(-(dx * dx + dy * dy));
            const crest = Math.exp(-((ny - ridge) * (ny - ridge)) / 0.032);
            const bottomFade = clamp01((0.92 - ny) / 0.32);
            v = clamp01(
              (aura * (0.62 + 0.3 * fold) + crest * 0.28) * bottomFade
            );
          } else {
            // Crisp sky highlight arching behind the pipeline down to deep sapphire below
            const dx = cx * 1.45;
            const dy = (ny - 0.24) * 1.9;
            const topLight = Math.exp(-(dx * dx + dy * dy));
            const waveBand =
              Math.exp(-((ny - ridge - 0.06) * (ny - ridge - 0.06)) / 0.055) *
              (0.6 + 0.4 * fold);
            // Darken lower third calmly so white headline, stats, and stack stay ultra-legible
            const bottomCalm = 1 - 0.56 * clamp01((ny - 0.54) / 0.34);
            v = clamp01(
              (topLight * 0.58 + waveBand * 0.48 + (1 - ny) * 0.32) * bottomCalm
            );
          }

          const scaled = v * last;
          const idx = Math.floor(scaled);
          const frac = scaled - idx;
          const threshold = BAYER_8[by + (x & 7)]!;
          const stop = Math.min(last, idx + (frac > threshold ? 1 : 0));
          const c = palette[stop]!;

          const p = (y * gw + x) << 2;
          data[p] = c[0];
          data[p + 1] = c[1];
          data[p + 2] = c[2];
          data[p + 3] = 255;
        }
      }

      ctx.putImageData(img, 0, 0);
    };

    resize();
    render(0);

    let raf = 0;
    let onScreen = true;
    let lastDraw = 0;
    const minFrameMs = 1000 / 12;
    const startMs = performance.now();

    const tick = (now: number) => {
      if (reducedMotion || paused || !onScreen || document.hidden) {
        raf = 0;
        return;
      }
      if (now - lastDraw >= minFrameMs) {
        lastDraw = now;
        render((now - startMs) / 1000);
      }
      raf = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (reducedMotion || paused) {
        return;
      }
      if (!raf && onScreen && !document.hidden) {
        raf = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    startLoop();

    const ro = new ResizeObserver(() => {
      resize();
      render(
        reducedMotion || paused ? 0 : (performance.now() - startMs) / 1000
      );
    });
    ro.observe(host);

    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry ? entry.isIntersecting : true;
      if (onScreen) startLoop();
      else stopLoop();
    });
    io.observe(host);

    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stopLoop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [isDark, paused, reducedMotion]);

  return (
    <canvas ref={canvasRef} aria-hidden="true" className="auth-reel__dither" />
  );
}

type Beat = 0 | 1 | 2;

const BEAT_DURATION_MS = 4000;

const CHAPTERS = [
  { id: 0 as Beat, index: "01", label: "Atomic Upload" },
  { id: 1 as Beat, index: "02", label: "Vector Search" },
  { id: 2 as Beat, index: "03", label: "Verified Citation" },
] as const;

const CORE_LABELS: Record<Beat, string> = {
  0: "outbox_events · commit",
  1: "HNSW cosine · 768d",
  2: "Match locked · 0.95",
};

const EQ_HEIGHTS = [8, 14, 10, 16, 12, 9, 14] as const;

const REAL_STATS = [
  { value: "~25 ms", label: "Single ACID commit" },
  { value: "768d", label: "pgvector HNSW index" },
  { value: "UUID v4", label: "Fenced job recovery" },
] as const;

const REAL_STACK = [
  "FastAPI",
  "PostgreSQL",
  "pgvector",
  "Redis",
  "Celery",
  "Gemini",
] as const;

export function AuthShowcase() {
  const reducedMotion = useReducedMotion();
  const [beat, setBeat] = useState<Beat>(0);
  const [paused, setPaused] = useState(false);
  const [cycleKey, setCycleKey] = useState(0);

  // Reduced-motion users always see the complete, connected Beat 3 frame.
  const activeBeat: Beat = reducedMotion ? 2 : beat;

  useEffect(() => {
    if (reducedMotion || paused) return;

    const timer = window.setTimeout(() => {
      setBeat((prev) => ((prev + 1) % 3) as Beat);
    }, BEAT_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [beat, cycleKey, paused, reducedMotion]);

  const handleSelectChapter = (next: Beat) => {
    setBeat(next);
    setCycleKey((k) => k + 1);
  };

  return (
    <section
      aria-label="Outbox pipeline animation"
      className="auth-reel px-6 py-5 xl:px-10 xl:py-8"
    >
      {/* Matching 8x8 Bayer-dithered cobalt backdrop */}
      <AuthDitherBackdrop paused={paused} reducedMotion={reducedMotion} />
      <div className="auth-reel__vignette" aria-hidden="true" />

      {/* Quiet playback toggle */}
      {!reducedMotion && (
        <button
          type="button"
          onClick={() => setPaused((prev) => !prev)}
          aria-label={paused ? "Play animation" : "Pause animation"}
          title={paused ? "Play" : "Pause"}
          className="absolute top-3.5 right-3.5 z-20 flex size-7 cursor-pointer items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/14 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/80 dark:text-zinc-500 dark:hover:bg-white/6 dark:hover:text-zinc-200"
        >
          {paused ? (
            <RiPlayMiniFill className="size-4 translate-x-[0.5px]" />
          ) : (
            <RiPauseMiniFill className="size-4" />
          )}
        </button>
      )}

      {/* Main motion-graphic stage */}
      <div className="relative z-10 my-auto flex w-full flex-col items-center justify-center gap-5 py-2 xl:gap-6">
        <div className="reel-stage" aria-hidden="true">
          {/* Flowing curved SVG Bezier light-trails */}
          <svg
            className="reel-beams"
            viewBox="0 0 560 336"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <linearGradient
                id="reel-beam-left"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="rgba(255,255,255,0.25)" />
                <stop offset="60%" stopColor="#a5f3fc" />
                <stop offset="100%" stopColor="#ffffff" />
              </linearGradient>
              <linearGradient
                id="reel-beam-right"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="55%" stopColor="#a7f3d0" />
                <stop offset="100%" stopColor="#34d399" />
              </linearGradient>
            </defs>

            {/* Base architectural dashed tracks (aligned to Outbox orb center y=136) */}
            <path
              className="reel-track"
              d="M 164 146 C 198 146, 210 136, 248 136"
            />
            <path
              className="reel-track"
              d="M 312 136 C 350 136, 362 146, 396 146"
            />

            {/* Animated light packets */}
            <path
              className={
                reducedMotion
                  ? "reel-pulse reel-pulse--settled"
                  : activeBeat === 0 || activeBeat === 1
                    ? "reel-pulse reel-pulse--active"
                    : "reel-pulse reel-pulse--settled"
              }
              stroke="url(#reel-beam-left)"
              d="M 164 146 C 198 146, 210 136, 248 136"
            />
            <path
              className={
                reducedMotion
                  ? "reel-pulse reel-pulse--settled"
                  : activeBeat === 1 || activeBeat === 2
                    ? "reel-pulse reel-pulse--active"
                    : "reel-pulse"
              }
              stroke="url(#reel-beam-right)"
              d="M 312 136 C 350 136, 362 146, 396 146"
            />
          </svg>

          {/* Node 1: Tactile PDF Document Sheet */}
          <div className="reel-card reel-pdf" data-focus={activeBeat === 0}>
            <span className="reel-pdf__corner" />
            <div className="reel-scan-beam" />

            <div className="flex items-center justify-between gap-1.5">
              <span className="inline-flex items-center rounded-[5px] bg-rose-600 px-1.5 py-0.5 text-[9.5px] leading-none font-bold tracking-wide text-white shadow-xs">
                PDF
              </span>
              <span className="inline-flex items-center gap-1 text-[9.5px] font-medium text-emerald-600 dark:text-emerald-400">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                <span>ACID</span>
              </span>
            </div>

            <p className="mt-2.5 truncate text-[10.5px] font-semibold text-zinc-900 dark:text-zinc-100">
              enterprise-sla.pdf
            </p>
            <p className="text-[9.5px] text-zinc-500 tabular-nums dark:text-zinc-400">
              14 pages · 42 chunks
            </p>

            {/* Page-aware chunk bands illuminated by scan beam */}
            <div className="mt-3 flex flex-col gap-1.5">
              <div className="reel-chunk-band" data-hot="false">
                <div className="reel-chunk-line w-4/5" />
                <div className="reel-chunk-line mt-1 w-3/5 opacity-60" />
              </div>

              <div className="reel-chunk-band" data-hot={activeBeat >= 0}>
                <div className="reel-chunk-line w-full" />
                <div className="reel-chunk-line mt-1 w-4/5 opacity-80" />
              </div>

              <div className="reel-chunk-band" data-hot="false">
                <div className="reel-chunk-line w-3/4 opacity-70" />
              </div>
            </div>
          </div>

          {/* Node 2: Center Outbox 768d Vector Core */}
          <div className="reel-core-wrap" data-focus={activeBeat === 1}>
            <div className="reel-orbit">
              <div className="reel-orbit__ring reel-orbit__ring--outer">
                <span className="reel-orbit__dot" />
              </div>
              <div className="reel-orbit__ring reel-orbit__ring--inner" />
              <div className="reel-core-orb">
                <LogoIcon className="size-9" />
              </div>
            </div>

            <div className="reel-eq">
              {EQ_HEIGHTS.map((height, idx) => (
                <span
                  key={idx}
                  className="reel-eq__bar"
                  style={{
                    height,
                    animationDelay: `${idx * 110}ms`,
                  }}
                />
              ))}
            </div>

            <div className="reel-core-pill">
              <span
                key={activeBeat}
                className="reel-label-swap font-mono text-[10px] tracking-tight"
              >
                {CORE_LABELS[activeBeat]}
              </span>
            </div>
          </div>

          {/* Node 3: Verified Answer & Citation Card */}
          <div className="reel-card reel-answer" data-focus={activeBeat === 2}>
            <div className="reel-answer__sheen" />

            <div className="flex items-center justify-between gap-1.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-700 dark:text-zinc-200">
                <RiShieldCheckLine className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Verified</span>
              </span>
              <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80 tabular-nums dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/70">
                95% match
              </span>
            </div>

            <p className="mt-2.5 text-[12.5px] leading-[1.35] font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
              10% credit applies automatically{" "}
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-[5px] bg-accent-600 px-1 align-[0.06em] font-mono text-[9.5px] leading-none font-semibold text-white tabular-nums dark:bg-accent-500">
                1
              </span>
            </p>
            <p className="mt-1 text-[10.5px] leading-[1.4] text-zinc-500 dark:text-zinc-400">
              when monthly uptime falls below 99.9%.
            </p>

            <div className="mt-3 rounded-lg bg-accent-50/80 px-2.5 py-2 ring-1 ring-accent-500/20 dark:bg-accent-950/45 dark:ring-accent-400/25">
              <p className="truncate text-[10px] font-semibold text-accent-700 dark:text-accent-300">
                Section 4.2 · Credits
              </p>
              <p className="mt-0.5 truncate font-mono text-[9.5px] text-zinc-600 tabular-nums dark:text-zinc-300">
                p. 4 · Chunk 4
              </p>
            </div>
          </div>
        </div>

        {/* Interactive chapter scrubber mirroring the 3 beats */}
        <div
          className="reel-chapters"
          role="tablist"
          aria-label="Pipeline stages"
        >
          {CHAPTERS.map((chapter) => {
            const isActive = activeBeat === chapter.id;
            const isDone = activeBeat > chapter.id;
            return (
              <button
                key={chapter.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-active={isActive}
                data-done={isDone}
                data-paused={paused}
                onClick={() => handleSelectChapter(chapter.id)}
                className="reel-chapter focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/80"
              >
                <span className="flex items-center gap-1.5 text-[11px] leading-none font-medium">
                  <span className="font-mono text-[10px] opacity-65 tabular-nums">
                    {chapter.index}
                  </span>
                  <span className="truncate">{chapter.label}</span>
                </span>
                <span className="reel-chapter__bar">
                  <span
                    key={isActive ? `${chapter.id}-${cycleKey}` : chapter.id}
                    className="reel-chapter__fill"
                  />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Reference-inspired editorial anchor + real technical specs + stack */}
      <div className="relative z-10 mx-auto flex w-full max-w-[520px] flex-col items-center text-center">
        <h2 className="text-balance text-[clamp(1.25rem,1.05rem+0.6vw,1.625rem)] leading-[1.2] font-medium tracking-[-0.025em] text-white dark:text-zinc-100">
          Ask your PDFs, verify every answer.
        </h2>
        <p className="mt-1.5 max-w-[46ch] text-pretty text-[13.5px] leading-[1.5] text-white/80 dark:text-zinc-400">
          Transactional PostgreSQL indexing and 768d pgvector retrieval, built
          for citations you can inspect.
        </p>

        <div className="mt-5 grid w-full grid-cols-3 gap-4 border-t border-white/18 pt-4 xl:mt-6 xl:pt-5 dark:border-white/8">
          {REAL_STATS.map((stat) => (
            <div
              key={stat.label}
              className="flex flex-col items-center gap-0.5"
            >
              <span className="font-sans text-[17px] font-semibold tracking-[-0.02em] text-white tabular-nums xl:text-[18px] dark:text-zinc-100">
                {stat.value}
              </span>
              <span className="text-[11.5px] leading-tight text-white/75 dark:text-zinc-500">
                {stat.label}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-white/14 pt-3.5 text-white/82 xl:mt-5 xl:pt-4 dark:border-white/6 dark:text-zinc-500">
          {REAL_STACK.map((name) => (
            <span
              key={name}
              className="text-[12.5px] font-semibold tracking-[-0.01em]"
            >
              {name}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
