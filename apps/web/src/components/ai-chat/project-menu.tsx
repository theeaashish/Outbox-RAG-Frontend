"use client";

import { useMemo } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon, Folder01Icon } from "@hugeicons/core-free-icons";
import {
  cn,
  Select,
  SelectContent,
  SelectGroup,
  SelectIcon,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@repo/ui";
import { popoverSurfaceClassName } from "./popover-surface";
import type { ProjectInfo } from "./types";

export const projectTriggerClassName =
  "inline-flex min-w-0 max-w-48 sm:max-w-60 items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs font-medium text-neutral-500 transition-colors hover:bg-black/[0.04] hover:text-neutral-900 focus:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400/60 disabled:cursor-not-allowed disabled:opacity-45 dark:text-neutral-400 dark:hover:bg-white/[0.06] dark:hover:text-neutral-100";

export interface ProjectMenuProps {
  project?: ProjectInfo;
  projects: readonly ProjectInfo[];
  onProjectChange: (projectId: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

export function ProjectMenu({
  project,
  projects,
  onProjectChange,
  placeholder = "Select a project",
  disabled = false,
}: ProjectMenuProps) {
  const items = useMemo(
    () => projects.map((item) => ({ value: item.id, label: item.name })),
    [projects]
  );

  return (
    <Select
      value={project?.id ?? null}
      items={items}
      disabled={disabled}
      onValueChange={(nextValue) => {
        if (typeof nextValue === "string" && nextValue !== project?.id) {
          onProjectChange(nextValue);
        }
      }}
    >
      <SelectTrigger
        variant="inline"
        aria-label={project ? `Project: ${project.name}` : placeholder}
        title={project?.name ?? placeholder}
        className={projectTriggerClassName}
      >
        <HugeiconsIcon
          icon={Folder01Icon}
          size={13}
          strokeWidth={1.65}
          className="shrink-0 text-neutral-400 dark:text-neutral-500"
          aria-hidden="true"
        />
        <SelectValue
          placeholder={placeholder}
          className="block min-w-0 flex-1 truncate text-left"
        />
        <SelectIcon>
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            size={12}
            strokeWidth={1.75}
            aria-hidden="true"
            className="shrink-0 text-neutral-400 transition-transform duration-200 group-data-popup-open:rotate-180"
          />
        </SelectIcon>
      </SelectTrigger>

      <SelectContent
        side="top"
        align="start"
        sideOffset={10}
        alignItemWithTrigger={false}
        className={cn(
          popoverSurfaceClassName,
          "w-64 max-w-[calc(100vw-2rem)] ring-0"
        )}
        listClassName="scrollbar-thin max-h-60 overflow-y-auto"
      >
        <SelectGroup>
          <SelectLabel className="px-2.5 pt-1.5 pb-1 text-[12px] font-medium text-neutral-500 dark:text-neutral-400">
            Projects
          </SelectLabel>
          {projects.map((item) => (
            <SelectItem
              key={item.id}
              value={item.id}
              label={item.name}
              showIndicator={false}
              className="cursor-pointer gap-2 rounded-[10px] px-2.5 py-2 text-[13px] text-neutral-900 focus:bg-transparent data-highlighted:bg-black/[0.045] data-selected:bg-black/[0.06] data-selected:font-medium dark:text-neutral-100 dark:data-highlighted:bg-white/[0.06] dark:data-selected:bg-white/[0.08]"
            >
              <HugeiconsIcon
                icon={Folder01Icon}
                size={14}
                strokeWidth={1.65}
                className="shrink-0 text-neutral-500 dark:text-neutral-400"
                aria-hidden="true"
              />
              <span className="truncate" title={item.name}>
                {item.name}
              </span>
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
