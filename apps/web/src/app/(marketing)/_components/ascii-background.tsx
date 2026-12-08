"use client";

import { useEffect, useRef } from "react";
import { useThemeMode } from "@repo/ui";

/**
 * Apple-minimalist typographic dot-matrix field for the marketing hero.
 * Uses only delicate geometric glyphs (no noisy `#`, `%`, `@`, or `+`) on
 * a Canvas 2D atlas with a generous calm center zone behind the headline
 * and CTAs, pausing offscreen and under prefers-reduced-motion.
 */
const RAMP = "  .·:∙◦";
const MONO_STACK =
  'ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace';
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (v) => (v + 0.5) / 16
);

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const hash2 = (x: number, y: number, s: number) => {
  let h =
    Math.imul(x | 0, 374761393) ^
    Math.imul(y | 0, 668265263) ^
    Math.imul(s | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function AsciiBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const theme = useThemeMode();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const host = canvas.parentElement;
    if (!host) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = mq.matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let cw = 10;
    let ch = 15;
    let cols = 0;
    let rows = 0;
    let ox = 0;
    let oy = 0;
    let glyphCount = RAMP.length;
    let fcols = 0;
    let frows = 0;
    let coarse = new Float32Array(0);
    let cur = new Float32Array(0);
    let state = new Int16Array(0);
    let tone = new Float32Array(0);
    let atlas: HTMLCanvasElement | null = null;

    const isDark = theme === "dark";
    const cellSize = 15;
    const seed = 42;

    const buildAtlas = () => {
      const fontPx = cellSize * 0.78 * dpr;
      const font = `500 ${fontPx}px ${MONO_STACK}`;
      const probeCanvas = document.createElement("canvas");
      const m = probeCanvas.getContext("2d");
      if (!m) return;
      m.font = font;
      const metrics = m.measureText("M");
      cw = Math.max(
        2,
        Math.round(Math.max(metrics.width * 1.42, cellSize * 0.78 * dpr))
      );
      ch = Math.max(4, Math.round(cellSize * dpr));

      probeCanvas.width = cw;
      probeCanvas.height = ch;
      const pg = probeCanvas.getContext("2d", { willReadFrequently: true });
      if (!pg) return;
      const base = Math.round(
        (ch + (metrics.actualBoundingBoxAscent || fontPx * 0.68)) / 2
      );

      // Keep the intentional geometric progression from faint dots to open rings
      const glyphs = [...RAMP];
      glyphCount = glyphs.length;

      atlas = document.createElement("canvas");
      atlas.width = cw * glyphCount;
      atlas.height = ch * 2;
      const a = atlas.getContext("2d");
      if (!a) return;

      a.clearRect(0, 0, atlas.width, atlas.height);
      a.font = font;
      a.textAlign = "center";
      a.textBaseline = "alphabetic";

      glyphs.forEach((c, i) => {
        if (c === " ") return;
        const k = glyphCount > 1 ? i / (glyphCount - 1) : 1;
        // Apple-quiet monochrome ink gradient with subtle blue signal highlights
        const inkAlpha = isDark
          ? 0.05 + 0.14 * Math.pow(k, 0.85)
          : 0.045 + 0.125 * Math.pow(k, 0.85);
        a.fillStyle = isDark
          ? `rgba(244, 244, 245, ${inkAlpha.toFixed(3)})`
          : `rgba(29, 29, 31, ${inkAlpha.toFixed(3)})`;
        a.fillText(c, i * cw + cw / 2, base);

        a.fillStyle = isDark
          ? "rgba(76, 130, 251, 0.28)"
          : "rgba(21, 93, 252, 0.22)";
        a.fillText(c, i * cw + cw / 2, ch + base);
      });
    };

    const layout = () => {
      width = host.clientWidth;
      height = host.clientHeight;
      if (!width || !height) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      buildAtlas();

      cols = Math.max(1, Math.floor(canvas.width / cw));
      rows = Math.max(1, Math.floor(canvas.height / ch));
      ox = Math.floor((canvas.width - cols * cw) / 2);
      oy = Math.floor((canvas.height - rows * ch) / 2);
      fcols = (cols >> 1) + 2;
      frows = (rows >> 1) + 2;
      coarse = new Float32Array(fcols * frows);
      cur = new Float32Array(cols * rows).fill(-9);
      state = new Int16Array(cols * rows).fill(-1);
      tone = new Float32Array(cols * rows);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    const drawFrame = (timeSec: number) => {
      if (!width || !height || !atlas) return;
      const asp = width / Math.max(1, height);
      const t = timeSec * 0.055;
      const top = glyphCount - 1;

      // Clear central calm zone behind headline, copy, CTAs, and stage center
      const calmAt = (x: number, y: number) => {
        const d = Math.hypot(x * 0.56, (y + 0.16) * 1.12);
        return 1 - 0.92 * (1 - smooth(0.18, 0.6, d));
      };

      // Two wide, unhurried harmonic sweeps across the studio field
      const field = (x: number, y: number) => {
        const w1 =
          0.5 +
          0.5 *
            Math.sin(x * 1.65 - t * 1.4 + Math.cos(y * 2.4 + t * 0.8) * 0.85);
        const w2 =
          0.5 +
          0.5 *
            Math.cos(
              x * 1.15 + y * 1.9 + t * 0.95 + Math.sin(x * 0.9 - t * 0.5)
            );
        const band = smooth(0.32, 0.92, w1 * 0.58 + w2 * 0.42);
        const edgeFade = smooth(asp * 0.54, asp * 0.3, Math.abs(x));
        const vertFade = smooth(0.52, 0.34, Math.abs(y));
        return band * edgeFade * vertFade * calmAt(x, y);
      };

      for (let fr = 0, i = 0; fr < frows; fr++) {
        const y = (oy + (fr * 2 + 0.5) * ch) / dpr / height - 0.5;
        for (let fc = 0; fc < fcols; fc++, i++) {
          const x = ((ox + (fc * 2 + 0.5) * cw) / dpr - width / 2) / height;
          coarse[i] = field(x, y);
        }
      }

      for (let r = 0, i = 0; r < rows; r++) {
        const fr = r >> 1;
        const ky = (r & 1) * 0.5;
        const o0 = fr * fcols;
        const o1 = o0 + fcols;
        for (let c = 0; c < cols; c++, i++) {
          const fc = c >> 1;
          const kx = (c & 1) * 0.5;
          const a = coarse[o0 + fc] ?? 0;
          const b = coarse[o0 + fc + 1] ?? 0;
          const d = coarse[o1 + fc] ?? 0;
          const e = coarse[o1 + fc + 1] ?? 0;
          tone[i] = (a + (b - a) * kx) * (1 - ky) + (d + (e - d) * kx) * ky;
        }
      }

      for (let i = 0, r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++, i++) {
          const tv = tone[i] ?? 0;
          const v = tv * top + (BAYER4[(r & 3) * 4 + (c & 3)]! - 0.5) * 0.65;
          let k = cur[i] ?? -9;
          if (k < 0 || Math.abs(v - k) > 0.75) {
            k = Math.max(0, Math.min(top, Math.round(v)));
            cur[i] = k;
          }
          if (tv < 0.06) k = 0;
          const acc = k >= top - 1 && tv > 0.62 && hash2(c, r, seed) < 0.08;
          const st = k + (acc ? glyphCount : 0);
          if (st !== state[i]) {
            state[i] = st;
            const x = ox + c * cw;
            const y = oy + r * ch;
            ctx.clearRect(x, y, cw, ch);
            if (k > 0) {
              ctx.drawImage(atlas, k * cw, acc ? ch : 0, cw, ch, x, y, cw, ch);
            }
          }
        }
      }
    };

    layout();

    let raf = 0;
    let onScreen = true;
    let lastDraw = 0;
    const minFrameMs = 1000 / 20;
    const startMs = performance.now();

    const tick = (now: number) => {
      if (reduced || !onScreen || document.hidden) {
        raf = 0;
        return;
      }
      if (now - lastDraw >= minFrameMs) {
        lastDraw = now;
        drawFrame((now - startMs) / 1000 + 7);
      }
      raf = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (reduced) {
        drawFrame(7);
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

    if (reduced) {
      drawFrame(7);
    } else {
      startLoop();
    }

    const ro = new ResizeObserver(() => {
      if (host.clientWidth !== width || host.clientHeight !== height) {
        layout();
        drawFrame(reduced ? 7 : (performance.now() - startMs) / 1000 + 7);
      }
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

    const onMotionChange = (e: MediaQueryListEvent) => {
      reduced = e.matches;
      if (reduced) {
        stopLoop();
        drawFrame(7);
      } else {
        startLoop();
      }
    };
    mq.addEventListener("change", onMotionChange);

    return () => {
      stopLoop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      mq.removeEventListener("change", onMotionChange);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full [mask-image:linear-gradient(to_bottom,transparent_0%,black_14%,black_84%,transparent_100%)]"
    />
  );
}
