"use client";

import {
  memo,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  Folder01Icon,
  GitBranchIcon,
  Infinity01Icon,
} from "@hugeicons/core-free-icons";

import { cn, Popover, PopoverContent, PopoverTrigger } from "@repo/ui";
import { AddMenu, type AddMenuProps } from "./add-menu";
import { ComposerActions } from "./composer-actions";
import { ContextMeter } from "./context-meter";
import { MenuRadioGroup } from "./menu-radio-group";
import {
  menuHeadingClassName,
  popoverSurfaceClassName,
} from "./popover-surface";
import { ProjectMenu, projectTriggerClassName } from "./project-menu";
import { DEFAULT_EFFORT, type ChatEffort, type Model } from "./constants";
import { EffortUnavailableNotice } from "./effort-unavailable-notice";
import type {
  ChatModelOption,
  ComposerAttachment,
  ComposerMode,
  ComposerStatus,
  ComposerSubmitData,
  DataAttributes,
  ProjectInfo,
} from "./types";
import { useComposerAutosize } from "@/hooks/ai-chat/use-composer-autosize";

export interface BranchInfo {
  id: string;
  name: string;
}

export type { ProjectInfo };

export interface AiChatComposerProps extends AddMenuProps {
  value: string;
  onChange: (value: string) => void;

  model: Model;
  effort: ChatEffort;
  balancedEnabled?: boolean;
  effortNotice?: string | null;
  onDismissEffortNotice?: () => void;

  onModelChange?: (model: Model) => void;
  onEffortChange?: (effort: ChatEffort) => void;

  models?: readonly ChatModelOption[];

  modelSelectorDisabled?: boolean;
  effortSelectorDisabled?: boolean;
  modeSelectorDisabled?: boolean;

  status?: ComposerStatus;

  mode?: ComposerMode;
  onModeChange?: (mode: ComposerMode) => void;

  attachments?: ComposerAttachment[];

  onSubmit: (data: ComposerSubmitData) => void;
  onCancel: () => void;

  onVoiceClick?: () => void;

  branch?: BranchInfo;
  onBranchClick?: () => void;

  project?: ProjectInfo;
  projects?: readonly ProjectInfo[];
  onProjectChange?: (projectId: string) => void;
  projectPlaceholder?: string;
  projectSelectorDisabled?: boolean;
  onProjectClick?: () => void;
  projectControl?: ReactNode;

  contextUsage?: number;

  placeholder?: string;
  disabled?: boolean;
  className?: string;
  controlData?: {
    surface?: DataAttributes;
    submitButton?: DataAttributes;
  };
}

const MODES: readonly { value: ComposerMode; label: string }[] = [
  { value: "chat", label: "Chat" },
  { value: "plan", label: "Plan" },
  { value: "agent", label: "Agent" },
];

export const AiChatComposer = memo(function AiChatComposer({
  value,
  onChange,
  model,
  effort,
  balancedEnabled = false,
  effortNotice,
  onDismissEffortNotice,
  onModelChange,
  onEffortChange,
  models,
  modelSelectorDisabled = false,
  effortSelectorDisabled = false,
  modeSelectorDisabled = false,
  status = "idle",
  mode = "chat",
  onModeChange,
  attachments,
  onSubmit,
  onCancel,
  onVoiceClick,
  branch,
  onBranchClick,
  project,
  projects,
  onProjectChange,
  projectPlaceholder,
  projectSelectorDisabled,
  onProjectClick,
  projectControl,
  contextUsage,
  onFilesClick,
  onGoalClick,
  onPlanClick,
  onDocumentsClick,
  onSpreadsheetsClick,
  onPresentationsClick,
  onCodeClick,
  placeholder = "Ask me anything",
  disabled = false,
  className,
  controlData,
}: AiChatComposerProps) {
  const {
    isMultiline,
    containerRef,
    textareaRef,
    ghostRef,
    addMenuRef,
    actionsRef,
    ghostWidth,
  } = useComposerAutosize(value);

  const [modeMenuOpen, setModeMenuOpen] = useState(false);

  const isGenerating = status === "submitting" || status === "streaming";
  const isCancelling = status === "cancelling";
  const isBusy = isGenerating || isCancelling;
  const controlsDisabled = disabled || isBusy;

  const isModeDisabled = controlsDisabled || modeSelectorDisabled;

  useEffect(() => {
    if (isModeDisabled) setModeMenuOpen(false);
  }, [isModeDisabled]);

  const isModeMenuOpen = modeMenuOpen && !isModeDisabled;

  const hasUploadingAttachments =
    attachments?.some((a) => a.status === "uploading") ?? false;
  const hasFailedAttachments =
    attachments?.some((a) => a.status === "error") ?? false;
  const hasReadyAttachments =
    attachments?.some((a) => a.status === "ready") ?? false;

  const canSubmit =
    (value.trim().length > 0 || hasReadyAttachments) &&
    !controlsDisabled &&
    !hasUploadingAttachments &&
    !hasFailedAttachments;

  const isSendDisabled = isCancelling
    ? true
    : isGenerating
      ? false
      : !canSubmit;
  const currentModeLabel = MODES.find((m) => m.value === mode)?.label ?? "Chat";

  const addMenuProps: AddMenuProps = {
    disabled: controlsDisabled,
    onFilesClick,
    onGoalClick,
    onPlanClick,
    onDocumentsClick,
    onSpreadsheetsClick,
    onPresentationsClick,
    onCodeClick,
  };

  const handleSubmit = useCallback(() => {
    if (isCancelling) return;

    if (isGenerating) {
      onCancel();
      return;
    }

    if (!canSubmit) return;

    onSubmit({
      text: value.trim(),
      model,
      effort,
      mode,
      attachments: attachments ?? [],
    });
  }, [
    isCancelling,
    isGenerating,
    canSubmit,
    value,
    model,
    effort,
    mode,
    attachments,
    onSubmit,
    onCancel,
  ]);

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    handleSubmit();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter") return;
    if (event.shiftKey || event.altKey) return;
    // Guard both standard and Safari/WebKit IME composition
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) {
      return;
    }

    event.preventDefault();
    handleSubmit();
  };

  const handleContainerMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (controlsDisabled) return;
    const target = event.target as HTMLElement | null;
    if (
      !target ||
      target.closest(
        "button, a, input, textarea, select, [role='button'], [role='slider'], [role='radio']"
      )
    ) {
      return;
    }
    event.preventDefault();
    textareaRef.current?.focus();
  };

  const hasProjectSelector = Boolean(projects?.length && onProjectChange);

  const hasFooterItems =
    Boolean(branch) ||
    Boolean(project) ||
    hasProjectSelector ||
    Boolean(projectControl) ||
    Boolean(onModeChange) ||
    typeof contextUsage === "number";

  return (
    <div className={cn("w-full", className)}>
      {effortNotice && onEffortChange ? (
        <EffortUnavailableNotice
          message={effortNotice}
          onSwitchToFast={() => {
            onEffortChange(DEFAULT_EFFORT);
            textareaRef.current?.focus();
          }}
          onDismiss={
            onDismissEffortNotice &&
            (() => {
              onDismissEffortNotice();
              textareaRef.current?.focus();
            })
          }
        />
      ) : null}
      {/* Offscreen ghost: measures text against the pill-mode width so multiline
          detection never feeds back through the wider multiline layout. */}
      <div
        ref={ghostRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 -left-2499.75 invisible select-none whitespace-pre-wrap wrap-break-word text-base leading-snug sm:text-sm"
        style={{ width: `${ghostWidth}px` }}
      />

      <form
        onSubmit={handleFormSubmit}
        aria-busy={isBusy}
        className="relative @container"
      >
        <div
          {...controlData?.surface}
          ref={containerRef}
          onMouseDown={handleContainerMouseDown}
          className={cn(
            "pointer-events-auto relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center transition-[border-radius,padding,border-color] duration-150 ease-out motion-reduce:transition-none",
            "border border-black/[0.08] bg-white dark:border-white/[0.08] dark:bg-[#1b1b1b]",
            "has-[textarea:focus]:border-black/[0.14] dark:has-[textarea:focus]:border-white/[0.15]",
            isMultiline
              ? "gap-y-1.5 rounded-[18px] p-2"
              : "gap-x-1.5 rounded-[24px] p-1.5 @max-[480px]:gap-x-1 @max-[480px]:gap-y-1.5 @max-[480px]:rounded-[18px] @max-[480px]:p-2"
          )}
        >
          <div
            ref={addMenuRef}
            className={cn(
              "shrink-0 justify-self-start",
              isMultiline
                ? "col-start-1 row-start-2 pt-0.5"
                : "col-start-1 row-start-1 @max-[480px]:row-start-2 @max-[480px]:pt-0.5"
            )}
          >
            <AddMenu {...addMenuProps} />
          </div>

          <div
            className={cn(
              "min-w-0",
              isMultiline
                ? "col-span-3 row-start-1 w-full px-2 pt-1 pb-0.5"
                : "col-start-2 row-start-1 px-1 @max-[480px]:col-span-3 @max-[480px]:w-full @max-[480px]:px-2 @max-[480px]:pt-1 @max-[480px]:pb-0.5"
            )}
          >
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(event) => onChange(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              aria-label="Message"
              rows={1}
              disabled={controlsDisabled}
              className={cn(
                "block w-full resize-none bg-transparent text-start text-base sm:text-sm text-neutral-900 placeholder:text-neutral-500 outline-none focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0 scrollbar-none dark:text-neutral-100 dark:placeholder:text-neutral-400 [&::-webkit-scrollbar]:hidden",
                isMultiline
                  ? "leading-relaxed"
                  : "overflow-hidden py-1 leading-snug"
              )}
            />
          </div>

          <div
            ref={actionsRef}
            className={cn(
              "min-w-0 max-w-full justify-self-end",
              isMultiline
                ? "col-start-2 col-span-2 row-start-2 pt-0.5"
                : "col-start-3 row-start-1 shrink-0 @max-[480px]:col-start-2 @max-[480px]:col-span-2 @max-[480px]:row-start-2 @max-[480px]:pt-0.5 @max-[480px]:shrink"
            )}
          >
            <ComposerActions
              model={model}
              effort={effort}
              balancedEnabled={balancedEnabled}
              onModelChange={onModelChange}
              onEffortChange={onEffortChange}
              disabled={controlsDisabled}
              modelSelectorDisabled={modelSelectorDisabled}
              effortSelectorDisabled={effortSelectorDisabled}
              isGenerating={isGenerating}
              isCancelling={isCancelling}
              sendDisabled={isSendDisabled}
              onCancel={onCancel}
              onVoiceClick={onVoiceClick}
              models={models}
              submitButtonData={controlData?.submitButton}
            />
          </div>
        </div>

        {/* Footer status row */}
        {hasFooterItems && (
          <div className="pointer-events-none mt-2 flex items-center justify-between px-2 text-xs font-medium text-neutral-500 dark:text-neutral-400">
            <div className="pointer-events-auto flex min-w-0 items-center gap-3">
              {branch ? (
                <button
                  type="button"
                  onClick={onBranchClick}
                  disabled={disabled}
                  className="flex cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-0.5 transition-colors hover:bg-black/[0.04] hover:text-neutral-900 focus:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400/60 disabled:opacity-45 dark:hover:bg-white/[0.06] dark:hover:text-neutral-100"
                >
                  <HugeiconsIcon
                    icon={GitBranchIcon}
                    size={13}
                    strokeWidth={1.65}
                    className="text-neutral-400"
                    aria-hidden
                  />
                  <span>{branch.name}</span>
                </button>
              ) : null}

              {projectControl ??
                (hasProjectSelector && projects && onProjectChange ? (
                  <ProjectMenu
                    project={project}
                    projects={projects}
                    onProjectChange={onProjectChange}
                    placeholder={projectPlaceholder}
                    disabled={projectSelectorDisabled ?? disabled}
                  />
                ) : project ? (
                  <button
                    type="button"
                    onClick={onProjectClick}
                    disabled={disabled}
                    className={projectTriggerClassName}
                  >
                    <HugeiconsIcon
                      icon={Folder01Icon}
                      size={13}
                      strokeWidth={1.65}
                      className="shrink-0 text-neutral-400"
                      aria-hidden="true"
                    />
                    <span className="truncate">{project.name}</span>
                    <HugeiconsIcon
                      icon={ArrowDown01Icon}
                      size={12}
                      strokeWidth={1.75}
                      className="shrink-0 text-neutral-400"
                      aria-hidden="true"
                    />
                  </button>
                ) : null)}
            </div>

            <div className="pointer-events-auto flex shrink-0 items-center gap-2.5">
              {!modeSelectorDisabled && onModeChange ? (
                <Popover
                  open={isModeMenuOpen}
                  onOpenChange={(next) =>
                    setModeMenuOpen(isModeDisabled ? false : next)
                  }
                >
                  <PopoverTrigger
                    render={
                      <button
                        type="button"
                        disabled={isModeDisabled}
                        className="flex cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-0.5 transition-colors hover:bg-black/[0.04] hover:text-neutral-900 focus:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400/60 disabled:opacity-45 dark:hover:bg-white/[0.06] dark:hover:text-neutral-100"
                      />
                    }
                  >
                    <HugeiconsIcon
                      icon={Infinity01Icon}
                      size={13}
                      strokeWidth={1.65}
                      className="text-neutral-400"
                      aria-hidden
                    />
                    <span>{currentModeLabel}</span>
                    <HugeiconsIcon
                      icon={ArrowDown01Icon}
                      size={12}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className={cn(
                        "text-neutral-400 transition-transform duration-200",
                        isModeMenuOpen && "rotate-180"
                      )}
                    />
                  </PopoverTrigger>

                  <PopoverContent
                    side="top"
                    align="end"
                    sideOffset={10}
                    className={cn(popoverSurfaceClassName, "w-48")}
                  >
                    <p className={cn(menuHeadingClassName, "pt-1.5")}>Mode</p>
                    <MenuRadioGroup
                      label="Mode"
                      options={MODES}
                      value={mode}
                      onChange={(next) => {
                        if (next !== mode) onModeChange(next);
                        setModeMenuOpen(false);
                      }}
                    />
                  </PopoverContent>
                </Popover>
              ) : (
                <div
                  title={
                    modeSelectorDisabled
                      ? "Mode selection is currently unavailable"
                      : undefined
                  }
                  className={cn(
                    "flex items-center gap-1.5 px-1.5 py-0.5 text-neutral-500 dark:text-neutral-400",
                    modeSelectorDisabled && "cursor-not-allowed opacity-50"
                  )}
                >
                  <HugeiconsIcon
                    icon={Infinity01Icon}
                    size={13}
                    strokeWidth={1.65}
                    className="text-neutral-400"
                    aria-hidden
                  />
                  <span>{currentModeLabel}</span>
                </div>
              )}

              {typeof contextUsage === "number" ? (
                <ContextMeter value={contextUsage} />
              ) : null}
            </div>
          </div>
        )}
      </form>
    </div>
  );
});

AiChatComposer.displayName = "AiChatComposer";
