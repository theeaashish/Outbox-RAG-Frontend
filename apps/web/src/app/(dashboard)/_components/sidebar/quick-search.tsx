"use client";

import { useSyncExternalStore, useEffect, type RefObject } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Search01Icon } from "@hugeicons/core-free-icons";
import { CloseButton, Kbd, SidebarCollapsible, cx } from "@repo/ui";

interface QuickSearchProps {
  collapsed: boolean;
  active: boolean;
  query: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onActivate: () => void;
  onClose: () => void;
  onQueryChange: (value: string) => void;
}

const subscribePlatform = () => () => {};
const shortcut = () =>
  /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘K" : "Ctrl K";

export function QuickSearch({
  collapsed,
  active,
  query,
  inputRef,
  onActivate,
  onClose,
  onQueryChange,
}: QuickSearchProps) {
  const keys = useSyncExternalStore(
    subscribePlatform,
    shortcut,
    () => "Ctrl K"
  );
  useEffect(() => {
    if (active) inputRef.current?.focus();
  }, [active, inputRef]);

  if (active && !collapsed) {
    return (
      <div className="flex h-[30px] w-full shrink-0 items-center gap-2 rounded-[8px] border border-black/[0.14] bg-white px-2 dark:border-white/[0.16] dark:bg-[#1a1a1a]">
        <HugeiconsIcon
          icon={Search01Icon}
          size={14}
          strokeWidth={1.7}
          className="shrink-0 text-neutral-400 dark:text-neutral-500"
          aria-hidden
        />
        <input
          ref={inputRef}
          type="search"
          aria-label="Search projects and chats"
          placeholder="Search…"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") onClose();
          }}
          className="min-w-0 flex-1 bg-transparent text-[13px] leading-none text-neutral-900 outline-none placeholder:text-neutral-400 dark:text-neutral-100 dark:placeholder:text-neutral-500"
        />
        <CloseButton
          size="2xs"
          aria-label="Close search"
          onClick={onClose}
          className="shrink-0"
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onActivate}
      title={collapsed ? "Search" : undefined}
      className={cx(
        "flex shrink-0 cursor-pointer items-center rounded-[8px] bg-black/[0.04] text-neutral-500 outline-none transition-colors hover:bg-black/[0.065] hover:text-neutral-800 focus-visible:ring-1 focus-visible:ring-neutral-400/50 dark:bg-white/[0.05] dark:text-neutral-400 dark:hover:bg-white/[0.08] dark:hover:text-neutral-200",
        collapsed
          ? "size-8.5 justify-center p-0"
          : "h-[30px] w-full justify-between gap-2 px-2 text-start"
      )}
    >
      <span
        className={cx(
          "flex min-w-0 items-center",
          collapsed ? "justify-center" : "gap-2"
        )}
      >
        <HugeiconsIcon
          icon={Search01Icon}
          size={14}
          strokeWidth={1.7}
          className="shrink-0"
          aria-hidden
        />
        <SidebarCollapsible collapsed={collapsed}>
          <span className="whitespace-nowrap text-[13px]">Search</span>
        </SidebarCollapsible>
      </span>
      <SidebarCollapsible collapsed={collapsed}>
        <span className="flex items-center max-md:hidden">
          <Kbd className="h-4.5 rounded-[5px] bg-transparent px-1 py-0 text-[11px] leading-none font-normal text-neutral-400 dark:text-neutral-500">
            {keys}
          </Kbd>
        </span>
      </SidebarCollapsible>
    </button>
  );
}
