"use client";

import { useThemeMode } from "@repo/ui";

// Cloud layers: vertical position, width, blur, drift speed, opacity
const CLOUDS = [
  { top: "6%", w: "46vw", h: "14vh", blur: 26, dur: 210, delay: -40, o: 0.55 },
  {
    top: "16%",
    w: "34vw",
    h: "11vh",
    blur: 20,
    dur: 160,
    delay: -120,
    o: 0.75,
  },
  { top: "30%", w: "52vw", h: "16vh", blur: 30, dur: 240, delay: -90, o: 0.5 },
  { top: "46%", w: "38vw", h: "12vh", blur: 22, dur: 180, delay: -20, o: 0.7 },
  { top: "62%", w: "60vw", h: "18vh", blur: 34, dur: 260, delay: -150, o: 0.6 },
];

// Film grain overlay to kill gradient banding (the "premium" look)
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

export function SkyBackground() {
  const theme = useThemeMode();
  const isDark = theme === "dark";

  // Light = airy pale daylight sky close to white, dark = deep dusk sky
  const sky = isDark
    ? "linear-gradient(to bottom, #050b1f 0%, #0b1a45 38%, #16337a 72%, #2a4fa8 100%)"
    : "linear-gradient(to bottom, #cce4ff 0%, #e7f2ff 30%, #f5f9ff 64%, #ffffff 100%)";

  // Sun / moon glow sitting high and slightly off-center
  const glow = isDark
    ? "radial-gradient(circle at 72% 18%, rgba(120,160,255,0.35) 0%, rgba(120,160,255,0.12) 28%, transparent 55%)"
    : "radial-gradient(circle at 72% 18%, rgba(255,250,235,0.95) 0%, rgba(255,244,214,0.45) 22%, transparent 55%)";

  // Cloud color: white by day, blue-tinted by night
  const cloud = isDark ? "168,190,255" : "255,255,255";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden mask-[linear-gradient(to_bottom,black_0%,black_80%,transparent_100%)]"
      style={{ background: sky }}
    >
      <style>{`
        @keyframes sky-drift {
          from { transform: translate3d(-60vw, 0, 0); }
          to { transform: translate3d(110vw, 0, 0); }
        }
        @keyframes sky-glow {
          0%, 100% { opacity: 0.85; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.06); }
        }
        @media (prefers-reduced-motion: reduce) {
          .sky-cloud, .sky-glow { animation: none !important; }
        }
      `}</style>

      <div
        className="sky-glow absolute inset-0"
        style={{
          background: glow,
          animation: "sky-glow 14s ease-in-out infinite",
        }}
      />

      {CLOUDS.map((c, i) => (
        <div
          key={i}
          className="sky-cloud absolute left-0 will-change-transform"
          style={{
            top: c.top,
            width: c.w,
            height: c.h,
            opacity: c.o,
            filter: `blur(${c.blur}px)`,
            // Puffy cloud = overlapping soft ellipses
            background: [
              `radial-gradient(closest-side at 22% 60%, rgba(${cloud},0.95), transparent)`,
              `radial-gradient(closest-side at 45% 40%, rgba(${cloud},1), transparent)`,
              `radial-gradient(closest-side at 68% 58%, rgba(${cloud},0.9), transparent)`,
              `radial-gradient(closest-side at 85% 66%, rgba(${cloud},0.7), transparent)`,
            ].join(","),
            animation: `sky-drift ${c.dur}s linear ${c.delay}s infinite`,
          }}
        />
      ))}

      <div
        className="absolute inset-0 opacity-7 mix-blend-overlay"
        style={{ backgroundImage: GRAIN }}
      />
    </div>
  );
}
