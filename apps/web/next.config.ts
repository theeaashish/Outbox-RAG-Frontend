import { resolve } from "node:path";
import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

const nextConfig: NextConfig = {
  transpilePackages: ["@repo/ui", "@repo/database", "@repo/env"],
  reactCompiler: true,
  turbopack: {
    root: resolve(__dirname, "../.."),
  },
};

export default function config(phase: string): NextConfig {
  if (phase === PHASE_PRODUCTION_BUILD) {
    const value = process.env.NEXT_PUBLIC_API_URL ?? "";
    const url = URL.canParse(value) ? new URL(value) : null;

    if (
      !url ||
      !/^https?:\/\//i.test(value) ||
      /[\s\\?#]/.test(value) ||
      url.username ||
      url.password
    ) {
      throw new Error(
        "Set NEXT_PUBLIC_API_URL to an absolute HTTP(S) API base URL without credentials, a query, or a fragment before building."
      );
    }
  }

  return nextConfig;
}
