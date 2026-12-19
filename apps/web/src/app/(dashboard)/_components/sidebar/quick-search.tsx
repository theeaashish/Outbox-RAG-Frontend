"use client";

import { useEffect, type RefObject } from "react";
import { RiSearchLine } from "@remixicon/react";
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

export function QuickSearch({
  collapsed,
  active,
  query,
  inputRef,
  onActivate,
  onClose,
  onQueryChange,
}: QuickSearchProps) {
  useEffect(() => {
    if (active) inputRef.current?.focus();
  }, [active, inputRef]);

  if (active && !collapsed) {
    return (
      <div className="flex h-8 w-full shrink-0 items-center gap-2 rounded-lg border border-accent-500 bg-white px-2.5 ring-1 ring-accent-500/35 dark:border-accent-400 dark:bg-zinc-900 dark:ring-accent-400/35">
        <RiSearchLine className="size-3.5 shrink-0 text-zinc-400" aria-hidden />
        <input
          ref={inputRef}
          type="search"
          aria-label="Search projects and chats"
          placeholder="Search projects & chats..."
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") onClose();
          }}
          className="min-w-0 flex-1 bg-transparent text-xs leading-none text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-100 dark:placeholder:text-zinc-500"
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
        "flex shrink-0 cursor-pointer items-center rounded-lg border border-zinc-200/90 bg-white text-zinc-500 shadow-2xs outline-none transition-colors hover:border-zinc-300 hover:text-zinc-700 focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/35 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200",
        collapsed
          ? "size-9 justify-center p-0"
          : "h-8 w-full justify-between gap-2 px-2.5 text-start"
      )}
    >
      <span
        className={cx(
          "flex min-w-0 items-center",
          collapsed ? "justify-center" : "gap-2"
        )}
      >
        <RiSearchLine className="size-3.5 shrink-0 text-zinc-500" aria-hidden />
        <SidebarCollapsible collapsed={collapsed}>
          <span className="whitespace-nowrap text-xs">Search</span>
        </SidebarCollapsible>
      </span>
      <SidebarCollapsible collapsed={collapsed}>
        <span className="flex items-center max-md:hidden">
          <Kbd className="h-5 rounded-md bg-zinc-100 px-1.5 py-0 text-[10px] leading-none font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
            {typeof navigator !== "undefined" &&
            /Mac|iPhone|iPad/.test(navigator.platform)
              ? "⌘K"
              : "Ctrl K"}
          </Kbd>
        </span>
      </SidebarCollapsible>
    </button>
  );
}
