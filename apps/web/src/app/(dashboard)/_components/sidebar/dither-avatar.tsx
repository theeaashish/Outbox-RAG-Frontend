"use client";

import { useMemo } from "react";
import { cx } from "@repo/ui";

/**
 * 4×4 Bayer ordered-dither threshold matrix normalized to 0..1.
 * Recreates the reference-library/avatar/dither-avatar.png aesthetic
 * deterministically from a user seed without initials.
 */
const BAYER_4X4 = [
  [0 / 16, 8 / 16, 2 / 16, 10 / 16],
  [12 / 16, 4 / 16, 14 / 16, 6 / 16],
  [3 / 16, 11 / 16, 1 / 16, 9 / 16],
  [15 / 16, 7 / 16, 13 / 16, 5 / 16],
] as const;

const PALETTES: readonly (readonly [string, string, string])[] = [
  // Deep cobalt -> sky -> soft mist (Outbox brand hue family)
  ["#1d4ed8", "#3b82f6", "#bfdbfe"],
  // Warm coral -> amber -> pale sun (reference dither-avatar palette)
  ["#e11d48", "#fb7185", "#fde68a"],
  // Emerald -> teal -> mint
  ["#047857", "#14b8a6", "#ccfbf1"],
  // Slate indigo -> periwinkle -> ice
  ["#3730a3", "#6366f1", "#e0e7ff"],
  // Burnt orange -> apricot -> cream
  ["#c2410c", "#fb923c", "#fef3c7"],
];

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function DitherAvatar({
  seed,
  size = 24,
  className,
}: {
  seed: string;
  size?: number;
  className?: string;
}) {
  const cells = useMemo(() => {
    const hash = hashSeed(seed || "outbox");
    const palette = PALETTES[hash % PALETTES.length] ?? PALETTES[0]!;
    const grid = 14;
    const angle = ((hash >> 4) % 360) * (Math.PI / 180);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const rects: { x: number; y: number; fill: string }[] = [];

    for (let y = 0; y < grid; y++) {
      for (let x = 0; x < grid; x++) {
        const nx = (x + 0.5) / grid - 0.5;
        const ny = (y + 0.5) / grid - 0.5;
        const proj = nx * dx + ny * dy + 0.5;
        const wave = 0.08 * Math.sin(nx * 4.2 + ny * 3.1 + ((hash >> 8) % 6));
        const t = Math.min(1, Math.max(0, proj + wave));
        const threshold = BAYER_4X4[y % 4]![x % 4]!;
        const scaled = t * (palette.length - 1);
        const index = Math.floor(scaled);
        const frac = scaled - index;
        const colorIndex = Math.min(
          palette.length - 1,
          frac > threshold ? index + 1 : index
        );
        rects.push({ x, y, fill: palette[colorIndex]! });
      }
    }
    return rects;
  }, [seed]);

  return (
    <svg
      viewBox="0 0 14 14"
      width={size}
      height={size}
      aria-hidden="true"
      shapeRendering="crispEdges"
      className={cx("shrink-0 overflow-hidden rounded-full", className)}
    >
      {cells.map((cell) => (
        <rect
          key={`${cell.x}-${cell.y}`}
          x={cell.x}
          y={cell.y}
          width={1}
          height={1}
          fill={cell.fill}
        />
      ))}
    </svg>
  );
}
