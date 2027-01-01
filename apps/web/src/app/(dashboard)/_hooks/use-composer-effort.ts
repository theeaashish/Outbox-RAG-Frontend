"use client";

import { useCallback, useState } from "react";
import { getWebEnv } from "@repo/env";
import {
  DEFAULT_EFFORT,
  validateEffortChoice,
  type ChatEffort,
} from "@/components/ai-chat";

export function useComposerEffort(initialEffort?: ChatEffort) {
  const balancedEnabled = getWebEnv().NEXT_PUBLIC_BALANCED_ENABLED;
  const [effort, select] = useState<ChatEffort>(
    balancedEnabled && initialEffort === "balanced"
      ? "balanced"
      : DEFAULT_EFFORT
  );
  const [effortNotice, setEffortNotice] = useState<string | null>(null);
  const clearEffortNotice = useCallback(() => setEffortNotice(null), []);

  const checkEffort = useCallback(
    (value: ChatEffort) => {
      const check = validateEffortChoice(value, balancedEnabled);
      if (!check.ok) {
        setEffortNotice(
          check.reason === "unavailable"
            ? "Balanced mode isn’t available right now. Choose Fast to send your message."
            : "That effort setting isn’t supported. Choose Fast to send your message."
        );
        return false;
      }
      setEffortNotice(null);
      return true;
    },
    [balancedEnabled]
  );

  const setEffort = useCallback(
    (next: ChatEffort) => {
      if (checkEffort(next)) select(next);
    },
    [checkEffort]
  );

  return {
    balancedEnabled,
    effort,
    setEffort,
    checkEffort,
    effortNotice,
    setEffortNotice,
    clearEffortNotice,
  };
}
