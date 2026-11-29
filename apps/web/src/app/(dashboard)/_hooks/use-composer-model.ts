"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { ChatModelOption, Model } from "@/components/ai-chat";
import {
  DEFAULT_MODEL,
  FALLBACK_CHAT_MODELS,
  formatChatModelOption,
  useChatModels,
  type ChatModelInfo,
} from "@/features/chat";

const MODEL_STORAGE_KEY = "preferred_chat_model";
const MODEL_STORAGE_EVENT = "preferred-chat-model-change";
let memoryModelPreference: string | null = null;

function subscribeModelPreference(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === MODEL_STORAGE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(MODEL_STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(MODEL_STORAGE_EVENT, callback);
  };
}

function getStoredModelPreference(): string | null {
  try {
    return (
      window.localStorage.getItem(MODEL_STORAGE_KEY) ?? memoryModelPreference
    );
  } catch {
    return memoryModelPreference;
  }
}

function setStoredModelPreference(modelId: string) {
  memoryModelPreference = modelId;
  try {
    window.localStorage.setItem(MODEL_STORAGE_KEY, modelId);
  } catch {
    // Restricted storage context; in-memory fallback preserves selection
  }
  window.dispatchEvent(new Event(MODEL_STORAGE_EVENT));
}

export function useComposerModel() {
  const { data: modelsData, isLoading: isLoadingModels } = useChatModels();
  const availableModels: ChatModelInfo[] = useMemo(() => {
    return modelsData?.models && modelsData.models.length > 0
      ? modelsData.models
      : FALLBACK_CHAT_MODELS;
  }, [modelsData]);

  const preferredModel = useSyncExternalStore(
    subscribeModelPreference,
    getStoredModelPreference,
    () => null
  );

  const model = useMemo(() => {
    if (
      preferredModel &&
      availableModels.some((m) => m.id === preferredModel)
    ) {
      return preferredModel;
    }
    const defaultModel = modelsData?.default_model;
    if (defaultModel && availableModels.some((m) => m.id === defaultModel)) {
      return defaultModel;
    }
    return availableModels[0]?.id ?? DEFAULT_MODEL;
  }, [preferredModel, availableModels, modelsData?.default_model]);

  const setModel = useCallback((nextModel: Model) => {
    setStoredModelPreference(nextModel);
  }, []);

  const modelOptions: ChatModelOption[] = useMemo(
    () => availableModels.map(formatChatModelOption),
    [availableModels]
  );

  return {
    model,
    setModel,
    modelOptions,
    isLoadingModels,
    shouldSendModel: Boolean(preferredModel || modelsData),
  };
}
