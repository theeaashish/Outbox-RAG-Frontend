"use client";

import { useEffect, useRef } from "react";
import { useThemeMode } from "@repo/ui";

export type HeroBackgroundVariant =
  | "dither"
  | "silk"
  | "fluted"
  | "contour"
  | "paper"
  | "horizon";

export interface HeroBackgroundProps {
  variant?: HeroBackgroundVariant;
}

/**
 * Fine monochrome film grain to prevent 8-bit banding across wide optical
 * gradients and give surfaces a printed, tactile finish.
 */
const GRAIN_URL =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

export function HeroBackground({ variant = "silk" }: HeroBackgroundProps) {
  const theme = useThemeMode();
  const isDark = theme === "dark";

  return (
    <div
      aria-hidden="true"
      className="hero-bg pointer-events-none absolute inset-0 overflow-hidden select-none"
      data-variant={variant}
      data-theme={isDark ? "dark" : "light"}
    >
      <style>{`
        @keyframes hb-flute-drift {
          0%, 100% { transform: translate3d(-2%, 0, 0) scale(1); }
          50% { transform: translate3d(2%, 14px, 0) scale(1.04); }
        }
        @keyframes hb-silk-drift {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(-1.5%, 10px, 0) scale(1.025); }
        }
        @keyframes hb-contour-drift {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(0, -10px, 0) scale(1.02); }
        }
        @keyframes hb-paper-breathe {
          0%, 100% { opacity: 0.9; transform: translate3d(0, 0, 0); }
          50% { opacity: 1; transform: translate3d(0, 8px, 0); }
        }
        .hb-flute-light {
          animation: hb-flute-drift 18s ease-in-out infinite;
          will-change: transform;
        }
        .hb-silk-drift {
          animation: hb-silk-drift 20s ease-in-out infinite;
          will-change: transform;
        }
        .hb-contour-drift {
          animation: hb-contour-drift 20s ease-in-out infinite;
          will-change: transform;
        }
        .hb-paper-breathe {
          animation: hb-paper-breathe 16s ease-in-out infinite;
          will-change: transform, opacity;
        }
        @media (prefers-reduced-motion: reduce) {
          .hb-flute-light,
          .hb-silk-drift,
          .hb-contour-drift,
          .hb-paper-breathe {
            animation: none !important;
          }
        }
      `}</style>

      {variant === "dither" && <DitherWaveLayer isDark={isDark} />}
      {variant === "silk" && <SilkRibbonLayer isDark={isDark} />}
      {variant === "fluted" && <FlutedGlassLayer isDark={isDark} />}
      {variant === "contour" && <ContourLayer isDark={isDark} />}
      {variant === "paper" && <PaperGlowLayer isDark={isDark} />}
      {variant === "horizon" && <HorizonLayer isDark={isDark} />}

      {/* Seamless dissolve into page ground */}
      <div
        className="absolute inset-x-0 bottom-0 h-52"
        style={{
          background: isDark
            ? "linear-gradient(to bottom, transparent 0%, #09090b 100%)"
            : "linear-gradient(to bottom, transparent 0%, #ffffff 100%)",
        }}
      />

      {/* Ultra-subtle matte film grain */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: GRAIN_URL,
          opacity: isDark ? 0.045 : 0.024,
          mixBlendMode: isDark ? "screen" : "multiply",
        }}
      />
    </div>
  );
}

/** 8x8 Bayer ordered-dithering threshold matrix normalized to [0, 1). */
const BAYER_8 = [
  0, 48, 12, 60, 3, 51, 15, 63, 32, 16, 44, 28, 35, 19, 47, 31, 8, 56, 4, 52,
  11, 59, 7, 55, 40, 24, 36, 20, 43, 27, 39, 23, 2, 50, 14, 62, 1, 49, 13, 61,
  34, 18, 46, 30, 33, 17, 45, 29, 10, 58, 6, 54, 9, 57, 5, 53, 42, 26, 38, 22,
  41, 25, 37, 21,
].map((v) => (v + 0.5) / 64);

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * Dither Wave: Editorial 8x8 Bayer-dithered cobalt/azure field rising behind
 * the OutboxStage and cradling the hero headline in crisp calm air.
 */
function DitherWaveLayer({ isDark }: { isDark: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const host = canvas.parentElement;
    if (!host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = mq.matches;

    const cell = 3; // Crisp editorial halftone pixel size in CSS px
    let gw = 0;
    let gh = 0;
    let img: ImageData | null = null;

    // Color ramps (strictly cobalt / azure / sky / ice — zero purple slop)
    const palette: [number, number, number][] = isDark
      ? [
          [9, 9, 11], // #09090b ground
          [11, 26, 72], // deep midnight navy
          [21, 68, 186], // royal sapphire
          [29, 98, 252], // electric cobalt
          [59, 146, 255], // azure
          [125, 200, 255], // luminous sky rim
        ]
      : [
          [255, 255, 255], // #ffffff ground
          [224, 238, 255], // pale ice blue
          [157, 201, 255], // crisp sky
          [78, 144, 255], // vivid azure
          [21, 93, 252], // Outbox brand cobalt (#155dfc)
          [14, 61, 184], // deep gallery sapphire
        ];

    // Split the wave into x and y terms using the angle addition identities.
    // The same 3px cells and animation phases now need trig once per axis,
    // instead of several times per pixel on every frame.
    const rowAt = (y: number) => {
      const ny = y / gh;
      const dy = (ny - 0.22) * 3.3;
      return {
        ny,
        topAir: clamp01((ny - 0.04) / 0.24),
        botFade: clamp01((1 - ny) / 0.26),
        calm: (isDark ? 0.48 : 0.72) * Math.exp(-dy * dy),
        ridgeCos: 0.03 * Math.cos(ny * 2.2),
        ridgeSin: 0.03 * Math.sin(ny * 2.2),
        foldCos: 0.5 * Math.cos(ny * 5),
        foldSin: 0.5 * Math.sin(ny * 5),
      };
    };
    let rows: ReturnType<typeof rowAt>[] = [];

    const resize = () => {
      const w = Math.ceil(host.clientWidth / cell);
      const h = Math.ceil(host.clientHeight / cell);
      if (!w || !h || (gw === w && gh === h)) return false;
      gw = w;
      gh = h;
      canvas.width = gw;
      canvas.height = gh;
      img = ctx.createImageData(gw, gh);
      rows = Array.from({ length: gh }, (_, y) => rowAt(y));
      return true;
    };

    const render = (t: number) => {
      if (!img) return;
      const data = img.data;
      const last = palette.length - 1;
      for (let x = 0; x < gw; x++) {
        const nx = x / gw;
        const cx = nx - 0.5;
        const dx = cx * 1.65;
        const calm = Math.exp(-dx * dx);
        const flankBoost = Math.min(1, cx * cx * 2.6);
        const crest =
          0.34 - 0.22 * (cx * cx * 3.1) + 0.055 * Math.sin(nx * 5.2 + t * 0.45);
        const ridgeAngle = nx * 9.5 - t * 0.32;
        const ridgeCos = Math.cos(ridgeAngle);
        const ridgeSin = Math.sin(ridgeAngle);
        const foldAngle = nx * 6.8 - t * 0.4 + Math.cos(nx * 3.4 + t * 0.25);
        const foldCos = Math.cos(foldAngle);
        const foldSin = Math.sin(foldAngle);

        for (let y = 0; y < gh; y++) {
          const row = rows[y]!;
          const { ny, topAir, botFade } = row;
          const by = (y & 7) << 3;
          const ridge =
            crest + ridgeCos * row.ridgeCos - ridgeSin * row.ridgeSin;
          const depth = clamp01((ny - ridge + 0.16) / 0.62);
          const calmMask = 1 - calm * row.calm;
          const fold = 0.5 + foldSin * row.foldCos + foldCos * row.foldSin;

          let v =
            (depth * (0.68 + 0.22 * fold) + flankBoost * 0.28 * topAir) *
            calmMask *
            botFade;

          // Slight highlight crest on dark mode so the wave edge reads crisply
          if (isDark) {
            const crestDist = Math.abs(ny - (ridge + 0.1));
            v += 0.22 * Math.exp(-(crestDist * crestDist) / 0.008) * botFade;
          }

          v = clamp01(v) * (isDark ? 0.96 : 0.88);

          // Ordered 8x8 Bayer dithering between adjacent palette stops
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
    let lastDraw = performance.now();
    const minFrameMs = 1000 / 12;
    const startMs = lastDraw;

    const tick = (now: number) => {
      if (reduced || !onScreen || document.hidden) {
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
      if (reduced) return;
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
      if (!resize()) return;
      lastDraw = performance.now();
      render(reduced ? 0 : (lastDraw - startMs) / 1000);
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

    const onMotion = (e: MediaQueryListEvent) => {
      reduced = e.matches;
      if (reduced) {
        stopLoop();
        render(0);
      } else {
        startLoop();
      }
    };
    mq.addEventListener("change", onMotion);

    return () => {
      stopLoop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      mq.removeEventListener("change", onMotion);
    };
  }, [isDark]);

  return (
    <div
      className="absolute inset-0"
      style={{
        background: isDark ? "#09090b" : "#f7faff",
      }}
    >
      <canvas
        ref={canvasRef}
        className="h-full w-full"
        style={{
          imageRendering: "pixelated",
          opacity: isDark ? 0.96 : 0.9,
        }}
      />
      {/* Gentle luminous top wash so header & headline stay ultra-crisp */}
      <div
        className="absolute inset-x-0 top-0 h-[36%]"
        style={{
          background: isDark
            ? "linear-gradient(to bottom, rgba(9,9,11,0.55) 0%, transparent 100%)"
            : "linear-gradient(to bottom, rgba(255,255,255,0.52) 0%, rgba(255,255,255,0.12) 60%, transparent 100%)",
        }}
      />
    </div>
  );
}

/**
 * Silk Ribbon: Sculptural curved sapphire/cobalt glass folds framing the hero
 * with smooth directional lighting and specular rim edges (no stripes, no dots).
 */
function SilkRibbonLayer({ isDark }: { isDark: boolean }) {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background: isDark
            ? "linear-gradient(180deg, #060b1c 0%, #091538 38%, #09090b 92%)"
            : "linear-gradient(180deg, #eef4ff 0%, #dceaff 40%, #f5f9ff 72%, #ffffff 100%)",
        }}
      />

      <svg
        className="hb-silk-drift absolute inset-0 h-full w-full"
        viewBox="0 0 1440 960"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <radialGradient
            id="hb-silk-glow-l"
            cx="0"
            cy="0"
            r="1"
            gradientUnits="userSpaceOnUse"
            gradientTransform="translate(160 280) rotate(22) scale(720 480)"
          >
            <stop
              stopColor={isDark ? "#2563eb" : "#3b82f6"}
              stopOpacity={isDark ? "0.62" : "0.52"}
            />
            <stop offset="1" stopColor="#155dfc" stopOpacity="0" />
          </radialGradient>

          <radialGradient
            id="hb-silk-glow-r"
            cx="0"
            cy="0"
            r="1"
            gradientUnits="userSpaceOnUse"
            gradientTransform="translate(1280 240) rotate(155) scale(740 500)"
          >
            <stop
              stopColor={isDark ? "#38bdf8" : "#2563eb"}
              stopOpacity={isDark ? "0.48" : "0.46"}
            />
            <stop offset="1" stopColor="#1d4ed8" stopOpacity="0" />
          </radialGradient>

          <linearGradient
            id="hb-silk-fold-1"
            x1="0"
            y1="0"
            x2="1440"
            y2="820"
            gradientUnits="userSpaceOnUse"
          >
            <stop
              offset="0"
              stopColor={isDark ? "#1e40af" : "#60a5fa"}
              stopOpacity={isDark ? "0.65" : "0.55"}
            />
            <stop
              offset="0.48"
              stopColor={isDark ? "#2563eb" : "#2563eb"}
              stopOpacity={isDark ? "0.45" : "0.42"}
            />
            <stop
              offset="1"
              stopColor={isDark ? "#0ea5e9" : "#93c5fd"}
              stopOpacity={isDark ? "0.22" : "0.2"}
            />
          </linearGradient>

          <linearGradient
            id="hb-silk-fold-2"
            x1="1440"
            y1="120"
            x2="120"
            y2="880"
            gradientUnits="userSpaceOnUse"
          >
            <stop
              offset="0"
              stopColor={isDark ? "#38bdf8" : "#3b82f6"}
              stopOpacity={isDark ? "0.48" : "0.48"}
            />
            <stop
              offset="0.52"
              stopColor={isDark ? "#1d4ed8" : "#155dfc"}
              stopOpacity={isDark ? "0.55" : "0.5"}
            />
            <stop
              offset="1"
              stopColor={isDark ? "#0c1e52" : "#dbeafe"}
              stopOpacity={isDark ? "0.35" : "0.1"}
            />
          </linearGradient>

          <linearGradient
            id="hb-silk-rim"
            x1="0"
            y1="0"
            x2="1440"
            y2="0"
            gradientUnits="userSpaceOnUse"
          >
            <stop
              offset="0"
              stopColor={isDark ? "#93c5fd" : "#ffffff"}
              stopOpacity="0"
            />
            <stop
              offset="0.35"
              stopColor={isDark ? "#bae6fd" : "#ffffff"}
              stopOpacity={isDark ? "0.5" : "0.85"}
            />
            <stop
              offset="0.7"
              stopColor={isDark ? "#60a5fa" : "#dbeafe"}
              stopOpacity={isDark ? "0.35" : "0.65"}
            />
            <stop
              offset="1"
              stopColor={isDark ? "#3b82f6" : "#ffffff"}
              stopOpacity="0"
            />
          </linearGradient>

          <filter
            id="hb-silk-blur"
            x="-15%"
            y="-15%"
            width="130%"
            height="130%"
          >
            <feGaussianBlur stdDeviation="24" />
          </filter>
        </defs>

        {/* Ambient cobalt light pools */}
        <rect width="1440" height="960" fill="url(#hb-silk-glow-l)" />
        <rect width="1440" height="960" fill="url(#hb-silk-glow-r)" />

        {/* Back sculptural sweeping fold */}
        <path
          d="M-120 620 C180 390, 520 490, 860 310 C1160 150, 1360 180, 1580 80 L1580 960 L-120 960 Z"
          fill="url(#hb-silk-fold-1)"
          filter="url(#hb-silk-blur)"
        />

        {/* Crisp optical crest highlight */}
        <path
          d="M-120 630 C190 400, 520 500, 860 320 C1160 160, 1360 190, 1580 90"
          stroke="url(#hb-silk-rim)"
          strokeWidth="1.5"
          opacity={isDark ? "0.8" : "0.95"}
        />

        {/* Front sweeping sapphire silk arc behind OutboxStage */}
        <path
          d="M-140 440 C160 540, 420 350, 740 470 C1040 582, 1280 360, 1580 410 L1580 960 L-140 960 Z"
          fill="url(#hb-silk-fold-2)"
        />

        {/* Second hairline glass rim */}
        <path
          d="M-140 440 C160 540, 420 350, 740 470 C1040 582, 1280 360, 1580 410"
          stroke="url(#hb-silk-rim)"
          strokeWidth="1.25"
          opacity={isDark ? "0.55" : "0.85"}
        />
      </svg>

      {/* Luminous calm pocket behind the headline so text stays razor-sharp */}
      <div
        className="absolute top-[5%] left-1/2 h-[320px] w-[780px] -translate-x-1/2 rounded-full"
        style={{
          filter: "blur(64px)",
          background: isDark
            ? "radial-gradient(closest-side, rgba(6, 12, 30, 0.56) 0%, transparent 100%)"
            : "radial-gradient(closest-side, rgba(255, 255, 255, 0.72) 0%, rgba(238, 245, 255, 0.35) 60%, transparent 100%)",
        }}
      />
    </>
  );
}

/**
 * Fluted Glass (default): Architectural reeded glass panels flanking the hero
 * with refracted sunlight/cobalt pools drifting slowly behind the ridges.
 * Center remains calm and legible behind the headline and OutboxStage.
 */
function FlutedGlassLayer({ isDark }: { isDark: boolean }) {
  return (
    <>
      {/* Base gallery surface — richer sky tint in light, deep sapphire-obsidian in dark */}
      <div
        className="absolute inset-0"
        style={{
          background: isDark
            ? "linear-gradient(180deg, #070d1f 0%, #080c17 50%, #09090b 100%)"
            : "linear-gradient(180deg, #d8e7ff 0%, #e8f1ff 36%, #f4f8ff 64%, #ffffff 100%)",
        }}
      />

      {/* Saturated refracted cobalt, sky, and cerulean light pools behind the glass flutes */}
      <div
        className="hb-flute-light absolute -top-[16%] left-1/2 h-[820px] w-[1540px] -translate-x-1/2"
        style={{
          filter: "blur(68px)",
          background: isDark
            ? [
                "radial-gradient(38% 54% at 18% 36%, rgba(29, 78, 216, 0.62) 0%, transparent 70%)",
                "radial-gradient(36% 52% at 82% 32%, rgba(37, 99, 235, 0.56) 0%, transparent 70%)",
                "radial-gradient(30% 44% at 50% 60%, rgba(59, 130, 246, 0.44) 0%, transparent 70%)",
                "radial-gradient(28% 36% at 32% 18%, rgba(56, 189, 248, 0.28) 0%, transparent 70%)",
                "radial-gradient(26% 36% at 68% 18%, rgba(99, 102, 241, 0.3) 0%, transparent 72%)",
              ].join(",")
            : [
                "radial-gradient(38% 58% at 14% 34%, rgba(37, 99, 235, 0.54) 0%, transparent 68%)",
                "radial-gradient(36% 54% at 86% 30%, rgba(21, 93, 252, 0.5) 0%, transparent 68%)",
                "radial-gradient(34% 48% at 50% 62%, rgba(59, 130, 246, 0.42) 0%, transparent 70%)",
                "radial-gradient(30% 40% at 30% 14%, rgba(56, 189, 248, 0.44) 0%, transparent 70%)",
                "radial-gradient(28% 38% at 72% 16%, rgba(99, 102, 241, 0.3) 0%, transparent 72%)",
              ].join(","),
        }}
      />

      {/* Crisp optical vertical fluted glass ribs */}
      <div
        className="absolute inset-x-0 top-0 h-[88%]"
        style={{
          backgroundImage: isDark
            ? "repeating-linear-gradient(90deg, rgba(255,255,255,0) 0px, rgba(147,197,253,0.05) 9px, rgba(191,219,254,0.14) 20px, rgba(2,6,23,0.46) 22px, rgba(2,6,23,0.1) 36px, rgba(255,255,255,0) 44px)"
            : "repeating-linear-gradient(90deg, rgba(255,255,255,0) 0px, rgba(255,255,255,0.68) 9px, rgba(255,255,255,0.92) 19px, rgba(21,93,252,0.18) 21px, rgba(37,99,235,0.045) 35px, rgba(255,255,255,0) 44px)",
          maskImage:
            "radial-gradient(ellipse 92% 76% at 50% 24%, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.85) 48%, rgba(0,0,0,1) 76%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 92% 76% at 50% 24%, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.85) 48%, rgba(0,0,0,1) 76%, transparent 100%)",
        }}
      />

      {/* Gentle luminous cushion right behind the headline so contrast stays razor-sharp */}
      <div
        className="absolute top-[6%] left-1/2 h-[340px] w-[760px] -translate-x-1/2 rounded-full"
        style={{
          filter: "blur(56px)",
          background: isDark
            ? "radial-gradient(closest-side, rgba(10, 18, 42, 0.56) 0%, transparent 100%)"
            : "radial-gradient(closest-side, rgba(255, 255, 255, 0.82) 0%, rgba(239, 246, 255, 0.42) 58%, transparent 100%)",
        }}
      />

      {/* Crisp top-edge optical specular catch-light */}
      <div
        className="absolute inset-x-0 top-0 h-44"
        style={{
          background: isDark
            ? "radial-gradient(58% 100% at 50% 0%, rgba(96, 165, 250, 0.24) 0%, transparent 78%)"
            : "radial-gradient(62% 100% at 50% 0%, rgba(255, 255, 255, 0.72) 0%, transparent 78%)",
        }}
      />
    </>
  );
}

/**
 * Contour: Editorial vector topographic curves evoking 768d embedding space.
 * Zero grid lines — just organic hairline contours framing the stage.
 */
function ContourLayer({ isDark }: { isDark: boolean }) {
  const stroke = isDark
    ? "rgba(147, 197, 253, 0.14)"
    : "rgba(21, 93, 252, 0.1)";
  const accentStroke = isDark
    ? "rgba(96, 165, 250, 0.24)"
    : "rgba(21, 93, 252, 0.18)";

  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background: isDark
            ? "radial-gradient(60% 42% at 50% 0%, rgba(37, 99, 235, 0.2) 0%, transparent 72%), linear-gradient(180deg, #0b0d14 0%, #09090b 68%)"
            : "radial-gradient(62% 44% at 50% 0%, rgba(219, 234, 254, 0.45) 0%, transparent 72%), linear-gradient(180deg, #fafcff 0%, #ffffff 70%)",
        }}
      />
      <svg
        className="hb-contour-drift absolute inset-x-0 -top-8 h-[680px] w-full"
        viewBox="0 0 1440 680"
        fill="none"
        preserveAspectRatio="xMidYMin slice"
        style={{
          maskImage:
            "radial-gradient(ellipse 92% 76% at 50% 34%, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.85) 56%, transparent 94%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 92% 76% at 50% 34%, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.85) 56%, transparent 94%)",
        }}
      >
        <path
          d="M -120 260 C 200 120, 480 420, 820 220 C 1100 55, 1320 180, 1580 90"
          stroke={accentStroke}
          strokeWidth="1"
        />
        <path
          d="M -120 310 C 220 165, 500 460, 840 265 C 1120 105, 1340 225, 1580 145"
          stroke={stroke}
          strokeWidth="1"
        />
        <path
          d="M -120 365 C 240 220, 520 500, 860 315 C 1140 160, 1360 270, 1580 205"
          stroke={stroke}
          strokeWidth="1"
        />
        <path
          d="M -120 425 C 260 280, 540 545, 880 370 C 1160 220, 1380 320, 1580 265"
          stroke={accentStroke}
          strokeWidth="1"
        />
        <path
          d="M -120 490 C 280 345, 560 590, 900 430 C 1180 285, 1400 375, 1580 330"
          stroke={stroke}
          strokeWidth="1"
        />
        <path
          d="M -120 190 C 180 60, 460 330, 800 145 C 1080 -10, 1300 110, 1580 30"
          stroke={stroke}
          strokeWidth="1"
        />
      </svg>
    </>
  );
}

/**
 * Paper Glow: Warm editorial ivory gallery tone paired with a restrained
 * sapphire backlight strictly peeking behind the OutboxStage window.
 */
function PaperGlowLayer({ isDark }: { isDark: boolean }) {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background: isDark
            ? "linear-gradient(180deg, #111113 0%, #09090b 65%)"
            : "linear-gradient(180deg, #f8f6f2 0%, #fcfbf9 48%, #ffffff 100%)",
        }}
      />
      <div
        className="hb-paper-breathe absolute top-[260px] left-1/2 h-[420px] w-[1080px] -translate-x-1/2 rounded-full"
        style={{
          filter: "blur(88px)",
          background: isDark
            ? "radial-gradient(closest-side, rgba(59, 114, 255, 0.24) 0%, rgba(21, 93, 252, 0.06) 62%, transparent 100%)"
            : "radial-gradient(closest-side, rgba(147, 197, 253, 0.34) 0%, rgba(219, 234, 254, 0.14) 60%, transparent 100%)",
        }}
      />
    </>
  );
}

/**
 * Horizon: Kept as an optional preset for quick A/B comparison.
 */
function HorizonLayer({ isDark }: { isDark: boolean }) {
  return (
    <div
      className="absolute inset-0"
      style={{
        background: isDark
          ? "radial-gradient(68% 48% at 50% -6%, rgba(56, 114, 255, 0.34) 0%, transparent 74%), linear-gradient(180deg, #0b1020 0%, #09090b 100%)"
          : "radial-gradient(66% 48% at 50% -8%, rgba(191, 219, 254, 0.72) 0%, transparent 72%), linear-gradient(180deg, #f3f7fe 0%, #ffffff 78%)",
      }}
    />
  );
}
