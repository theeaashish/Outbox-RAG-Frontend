"use client";

import { useCallback, useEffect, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CodeIcon,
  File01Icon,
  File02Icon,
  PlusSignIcon,
  Presentation01Icon,
  SlidersHorizontalIcon,
  Table01Icon,
  Target01Icon,
} from "@hugeicons/core-free-icons";

import { cn, Popover, PopoverContent, PopoverTrigger } from "@repo/ui";
import { MenuDivider, MenuRow, PluginIcon } from "./menu-items";
import {
  menuHeadingClassName,
  popoverSurfaceClassName,
} from "./popover-surface";

export interface AddMenuProps {
  disabled?: boolean;

  onFilesClick?: () => void;
  onGoalClick?: () => void;
  onPlanClick?: () => void;
  onDocumentsClick?: () => void;
  onSpreadsheetsClick?: () => void;
  onPresentationsClick?: () => void;
  onCodeClick?: () => void;
}

/** "+" button that opens the "Add / Plugins" popover. */
export function AddMenu({
  disabled = false,
  onFilesClick,
  onGoalClick,
  onPlanClick,
  onDocumentsClick,
  onSpreadsheetsClick,
  onPresentationsClick,
  onCodeClick,
}: AddMenuProps) {
  const [open, setOpen] = useState(false);

  // Close and reset state when composer disables so the menu never ghosts back open.
  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  const isOpen = open && !disabled;

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      setOpen(disabled ? false : nextOpen);
    },
    [disabled]
  );

  const handleAction = (callback?: () => void) => {
    if (disabled || !callback) return;
    setOpen(false);
    callback();
  };

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <button
            type="button"
            disabled={disabled}
            aria-label={isOpen ? "Close add menu" : "Open add menu"}
            className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-neutral-500 shadow-none transition-colors hover:bg-black/[0.05] hover:text-neutral-900 focus:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400/60 disabled:pointer-events-none disabled:opacity-45 dark:text-neutral-400 dark:hover:bg-white/[0.07] dark:hover:text-neutral-100"
          />
        }
      >
        <HugeiconsIcon
          icon={PlusSignIcon}
          size={16}
          strokeWidth={1.8}
          aria-hidden="true"
          className={cn(
            "transition-transform duration-200",
            isOpen && "rotate-45"
          )}
        />
      </PopoverTrigger>

      <PopoverContent
        side="top"
        align="start"
        sideOffset={10}
        className={cn(popoverSurfaceClassName, "w-76 max-w-[calc(100vw-2rem)]")}
      >
        <p className={cn(menuHeadingClassName, "pt-1.5")}>Add</p>

        <MenuRow
          icon={
            <HugeiconsIcon icon={File02Icon} size={15} strokeWidth={1.65} />
          }
          title="Files and folders"
          onClick={() => handleAction(onFilesClick)}
          disabled={disabled || !onFilesClick}
        />
        <MenuRow
          icon={
            <HugeiconsIcon icon={Target01Icon} size={15} strokeWidth={1.65} />
          }
          title="Goal"
          desc="Set a goal for faster results"
          onClick={() => handleAction(onGoalClick)}
          disabled={disabled || !onGoalClick}
        />
        <MenuRow
          icon={
            <HugeiconsIcon
              icon={SlidersHorizontalIcon}
              size={15}
              strokeWidth={1.65}
            />
          }
          title="Plan mode"
          desc="Manage complex tasks"
          onClick={() => handleAction(onPlanClick)}
          disabled={disabled || !onPlanClick}
        />

        <MenuDivider />

        <p className={cn(menuHeadingClassName, "pt-1")}>Plugins</p>

        <MenuRow
          icon={
            <PluginIcon className="bg-accent-600">
              <HugeiconsIcon icon={File01Icon} size={13} strokeWidth={1.7} />
            </PluginIcon>
          }
          title="Documents"
          desc="Create and edit documents"
          onClick={() => handleAction(onDocumentsClick)}
          disabled={disabled || !onDocumentsClick}
        />
        <MenuRow
          icon={
            <PluginIcon className="bg-sky-500">
              <HugeiconsIcon icon={Table01Icon} size={13} strokeWidth={1.7} />
            </PluginIcon>
          }
          title="Spreadsheets"
          desc="Generate spreadsheets"
          onClick={() => handleAction(onSpreadsheetsClick)}
          disabled={disabled || !onSpreadsheetsClick}
        />
        <MenuRow
          icon={
            <PluginIcon className="bg-indigo-500">
              <HugeiconsIcon
                icon={Presentation01Icon}
                size={13}
                strokeWidth={1.7}
              />
            </PluginIcon>
          }
          title="Presentations"
          desc="Create visual decks"
          onClick={() => handleAction(onPresentationsClick)}
          disabled={disabled || !onPresentationsClick}
        />
        <MenuRow
          icon={
            <PluginIcon className="bg-emerald-500">
              <HugeiconsIcon icon={CodeIcon} size={13} strokeWidth={1.7} />
            </PluginIcon>
          }
          title="Code blocks"
          desc="Write and edit code"
          onClick={() => handleAction(onCodeClick)}
          disabled={disabled || !onCodeClick}
        />
      </PopoverContent>
    </Popover>
  );
}
