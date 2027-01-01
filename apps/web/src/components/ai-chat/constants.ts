export type Model = string;

export const CHAT_EFFORTS = ["fast", "balanced"] as const;
export type ChatEffort = (typeof CHAT_EFFORTS)[number];
export const DEFAULT_EFFORT: ChatEffort = "fast";

const EFFORT_OPTIONS = {
  fast: {
    label: "Fast",
    hint: "Direct answer from your project’s documents.",
  },
  balanced: {
    label: "Balanced",
    hint: "Focused searches with an optional follow‑up.",
  },
} satisfies Record<ChatEffort, { label: string; hint: string }>;

export function isChatEffort(value: unknown): value is ChatEffort {
  return CHAT_EFFORTS.some((effort) => effort === value);
}

export function getEffortOption(effort: ChatEffort) {
  return EFFORT_OPTIONS[effort];
}

export function getEffortLabel(effort: ChatEffort): string {
  return getEffortOption(effort).label;
}

export type EffortChoiceValidation =
  | { ok: true; effort: ChatEffort }
  | { ok: false; reason: "invalid" | "unavailable" };

export function validateEffortChoice(
  effort: unknown,
  balancedEnabled: boolean
): EffortChoiceValidation {
  if (!isChatEffort(effort)) {
    return { ok: false, reason: "invalid" };
  }
  if (effort === "balanced" && !balancedEnabled) {
    return { ok: false, reason: "unavailable" };
  }
  return { ok: true, effort };
}
