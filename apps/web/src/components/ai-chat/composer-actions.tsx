import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowUp02Icon,
  Loading03Icon,
  Mic01Icon,
  StopIcon,
} from "@hugeicons/core-free-icons";
import { BoardButton } from "@repo/ui";
import { ModelMenu } from "./model-menu";
import type { ChatEffort, Model } from "./constants";
import type { ChatModelOption, DataAttributes } from "./types";

interface ComposerActionsProps {
  model: Model;
  effort: ChatEffort;
  balancedEnabled?: boolean;
  onModelChange?: (model: Model) => void;
  onEffortChange?: (effort: ChatEffort) => void;
  disabled: boolean;
  modelSelectorDisabled?: boolean;
  effortSelectorDisabled?: boolean;
  isGenerating: boolean;
  isCancelling: boolean;
  sendDisabled: boolean;
  onCancel: () => void;
  onVoiceClick?: () => void;
  models?: readonly ChatModelOption[];
  submitButtonData?: DataAttributes;
}

export function ComposerActions({
  model,
  effort,
  balancedEnabled = false,
  onModelChange,
  onEffortChange,
  disabled,
  modelSelectorDisabled = false,
  effortSelectorDisabled = false,
  isGenerating,
  isCancelling,
  sendDisabled,
  onCancel,
  onVoiceClick,
  models,
  submitButtonData,
}: ComposerActionsProps) {
  const isBusy = isGenerating || isCancelling;

  return (
    <div className="flex min-w-0 max-w-full items-center gap-1">
      <ModelMenu
        model={model}
        effort={effort}
        balancedEnabled={balancedEnabled}
        onModelChange={onModelChange}
        onEffortChange={onEffortChange}
        disabled={disabled}
        modelSelectorDisabled={modelSelectorDisabled}
        effortSelectorDisabled={effortSelectorDisabled}
        models={models}
      />

      {onVoiceClick && (
        <button
          type="button"
          disabled={disabled || isBusy}
          onClick={onVoiceClick}
          aria-label="Voice input"
          className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-black/[0.05] hover:text-neutral-900 focus:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400/60 disabled:pointer-events-none disabled:opacity-45 dark:text-neutral-400 dark:hover:bg-white/[0.07] dark:hover:text-neutral-100"
        >
          <HugeiconsIcon
            icon={Mic01Icon}
            size={15}
            strokeWidth={1.7}
            aria-hidden
          />
        </button>
      )}

      <BoardButton
        {...submitButtonData}
        variant="primary"
        size="small"
        iconOnly
        type={isBusy ? "button" : "submit"}
        disabled={isCancelling || (!isGenerating && sendDisabled)}
        onClick={isGenerating ? onCancel : undefined}
        aria-label={
          isCancelling
            ? "Stopping generation"
            : isGenerating
              ? "Stop generation"
              : "Send message"
        }
        className="size-7 shrink-0 rounded-full"
      >
        {isCancelling ? (
          <HugeiconsIcon
            icon={Loading03Icon}
            size={14}
            strokeWidth={1.9}
            className="animate-spin"
            aria-hidden
          />
        ) : isGenerating ? (
          <HugeiconsIcon
            icon={StopIcon}
            size={11}
            fill="currentColor"
            aria-hidden
          />
        ) : (
          <HugeiconsIcon
            icon={ArrowUp02Icon}
            size={15}
            strokeWidth={2}
            aria-hidden
          />
        )}
      </BoardButton>
    </div>
  );
}
