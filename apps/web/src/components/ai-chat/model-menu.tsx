"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { cn, Popover, PopoverContent, PopoverTrigger } from "@repo/ui";
import {
  DEFAULT_EFFORT,
  getEffortLabel,
  getEffortOption,
  isChatEffort,
  type ChatEffort,
  type Model,
} from "./constants";
import type { ChatModelOption } from "./types";
import { EffortSlider } from "./effort-slider";
import { MenuDivider } from "./menu-items";
import { MenuRadioGroup } from "./menu-radio-group";
import {
  menuHeadingClassName,
  popoverSurfaceClassName,
} from "./popover-surface";

export interface ModelMenuProps {
  model: Model;
  effort: ChatEffort;
  balancedEnabled?: boolean;
  onModelChange?: (model: Model) => void;
  onEffortChange?: (effort: ChatEffort) => void;
  disabled?: boolean;
  modelSelectorDisabled?: boolean;
  effortSelectorDisabled?: boolean;
  models?: readonly ChatModelOption[];
}

export function ModelMenu({
  model,
  effort,
  balancedEnabled = false,
  onModelChange,
  onEffortChange,
  disabled = false,
  modelSelectorDisabled = false,
  effortSelectorDisabled = false,
  models = [],
}: ModelMenuProps) {
  const [open, setOpen] = useState(false);

  const safeEffort: ChatEffort =
    balancedEnabled && isChatEffort(effort) ? effort : DEFAULT_EFFORT;
  const effortLabel = getEffortLabel(safeEffort);
  const fastOption = getEffortOption("fast");

  const canSelectModel =
    !disabled && !modelSelectorDisabled && models.length > 0;
  const canSelectEffort =
    balancedEnabled && !disabled && !effortSelectorDisabled;
  const isTriggerDisabled = disabled || (!canSelectModel && !canSelectEffort);

  useEffect(() => {
    if (isTriggerDisabled) setOpen(false);
  }, [isTriggerDisabled]);

  const isOpen = open && !isTriggerDisabled;

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      setOpen(isTriggerDisabled ? false : nextOpen);
    },
    [isTriggerDisabled]
  );

  const selectedModel = useMemo(
    () => models.find((m) => m.id === model),
    [models, model]
  );

  const modelOptions = useMemo(
    () =>
      models.map((m) => ({
        value: m.id,
        label: m.label,
        description: m.description,
        disabled: m.disabled,
      })),
    [models]
  );

  const displayLabel =
    selectedModel?.shortLabel ?? selectedModel?.label ?? model;
  const fullModelLabel = selectedModel?.label ?? model;

  const triggerTitle = disabled
    ? fullModelLabel
    : isTriggerDisabled
      ? "Model selection is currently unavailable"
      : balancedEnabled
        ? `${fullModelLabel} (${effortLabel})`
        : fullModelLabel;

  const triggerAriaLabel = balancedEnabled
    ? `Model: ${fullModelLabel}, Effort: ${effortLabel}`
    : `Model: ${fullModelLabel}`;

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <button
            type="button"
            disabled={isTriggerDisabled}
            title={triggerTitle}
            aria-label={triggerAriaLabel}
            className={cn(
              "inline-flex h-7 min-w-0 max-w-full cursor-pointer items-center rounded-full px-2 text-xs font-medium text-neutral-600 transition-[background-color,color,transform] duration-150 ease-out hover:bg-black/[0.05] hover:text-neutral-900 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100 dark:text-neutral-300 dark:hover:bg-white/[0.07] dark:hover:text-neutral-100",
              isOpen &&
                "bg-black/[0.05] text-neutral-900 dark:bg-white/[0.07] dark:text-neutral-100"
            )}
          />
        }
      >
        <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
          <span className="min-w-0 max-w-44 truncate">{displayLabel}</span>
          {balancedEnabled ? (
            <span className="shrink-0 whitespace-nowrap font-normal text-neutral-600 dark:text-neutral-400">
              {effortLabel}
            </span>
          ) : null}
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            size={13}
            strokeWidth={1.75}
            aria-hidden="true"
            className={cn(
              "shrink-0 text-neutral-400 transition-transform duration-150 ease-out motion-reduce:transition-none dark:text-neutral-500",
              isOpen && "rotate-180"
            )}
          />
        </span>
      </PopoverTrigger>

      <PopoverContent
        side="top"
        align="end"
        sideOffset={10}
        className={cn(
          popoverSurfaceClassName,
          "max-h-(--available-height) w-72 max-w-[calc(100vw-2rem)] overflow-y-auto *:shrink-0"
        )}
      >
        <p className={cn(menuHeadingClassName, "pt-1.5")}>Models</p>

        <MenuRadioGroup
          label="Models"
          options={modelOptions}
          value={model}
          disabled={!canSelectModel}
          emptyLabel="No models available"
          onChange={(next) => {
            if (!canSelectModel) return;
            if (next !== model) onModelChange?.(next);
            setOpen(false);
          }}
        />

        <MenuDivider className="my-1.5" />

        <div className="px-2.5 pb-2.5">
          <div className="flex items-baseline gap-1.5">
            <span className="text-xs text-neutral-500 dark:text-neutral-400">
              Effort
            </span>
            <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
              {effortLabel}
            </span>
          </div>

          {balancedEnabled ? (
            <EffortSlider
              className="mt-2"
              value={safeEffort}
              disabled={!canSelectEffort}
              onChange={(next) => {
                if (!canSelectEffort) return;
                onEffortChange?.(next);
              }}
            />
          ) : (
            <p className="mt-1.5 text-[11.5px] leading-snug text-pretty text-neutral-500 dark:text-neutral-400">
              {fastOption.hint}
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
