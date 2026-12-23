"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { cn, Popover, PopoverContent, PopoverTrigger } from "@repo/ui";
import { EFFORT_LEVELS, type Model } from "./constants";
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
  effort: number;
  onModelChange?: (model: Model) => void;
  onEffortChange?: (effort: number) => void;
  disabled?: boolean;
  modelSelectorDisabled?: boolean;
  effortSelectorDisabled?: boolean;
  models?: readonly ChatModelOption[];
}

const MAX_EFFORT_INDEX = EFFORT_LEVELS.length - 1;

export function ModelMenu({
  model,
  effort,
  onModelChange,
  onEffortChange,
  disabled = false,
  modelSelectorDisabled = false,
  effortSelectorDisabled = false,
  models = [],
}: ModelMenuProps) {
  const [open, setOpen] = useState(false);

  const safeEffort = Number.isFinite(effort)
    ? Math.min(Math.max(Math.round(effort), 0), MAX_EFFORT_INDEX)
    : 0;

  const canSelectModel =
    !disabled && !modelSelectorDisabled && models.length > 0;
  const canSelectEffort = !disabled && !effortSelectorDisabled;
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

  const triggerTitle = disabled
    ? (selectedModel?.label ?? model)
    : isTriggerDisabled
      ? "Model selection is currently unavailable"
      : (selectedModel?.label ?? model);

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <button
            type="button"
            disabled={isTriggerDisabled}
            title={triggerTitle}
            aria-label={`Model: ${selectedModel?.label ?? model}`}
            className={cn(
              "inline-flex h-7 cursor-pointer items-center rounded-full px-2 text-xs font-medium text-neutral-500 transition-colors hover:bg-black/[0.05] hover:text-neutral-900 focus:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400/60 disabled:cursor-not-allowed disabled:opacity-45 dark:text-neutral-400 dark:hover:bg-white/[0.07] dark:hover:text-neutral-100",
              isOpen &&
                "bg-black/[0.05] text-neutral-900 dark:bg-white/[0.07] dark:text-neutral-100"
            )}
          />
        }
      >
        <span className="inline-flex items-center gap-1">
          <span className="max-w-44 truncate">{displayLabel}</span>
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            size={13}
            strokeWidth={1.75}
            aria-hidden="true"
            className={cn(
              "text-neutral-400 transition-transform duration-200 dark:text-neutral-500",
              isOpen && "rotate-180"
            )}
          />
        </span>
      </PopoverTrigger>

      <PopoverContent
        side="top"
        align="end"
        sideOffset={10}
        className={cn(popoverSurfaceClassName, "w-72")}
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
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs text-neutral-500 dark:text-neutral-400">
              Effort
            </span>
            <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
              {EFFORT_LEVELS[safeEffort]}
            </span>
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px] text-neutral-400">
            <span>Faster</span>
            <span>Smarter</span>
          </div>

          <EffortSlider
            className="mt-1"
            value={safeEffort}
            disabled={!canSelectEffort}
            onChange={(next) => {
              if (!canSelectEffort) return;
              onEffortChange?.(next);
            }}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
