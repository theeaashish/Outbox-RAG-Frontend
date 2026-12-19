import Link from "next/link";
import type { ComponentType } from "react";
import { SidebarCollapsible, cx } from "@repo/ui";

export interface NavAction {
  label: string;
  icon: ComponentType<{ className?: string }>;
  href?: string;
  active?: boolean;
  onClick?: () => void;
}

export function SidebarNavItem({
  label,
  icon: Icon,
  href,
  active,
  onClick,
  collapsed,
}: NavAction & { collapsed: boolean }) {
  const className = cx(
    "flex shrink-0 cursor-pointer items-center rounded-lg text-xs font-medium outline-none transition-colors focus-visible:ring-1 focus-visible:ring-ring/35",
    active
      ? "bg-zinc-200/60 text-zinc-950 dark:bg-zinc-800 dark:text-zinc-50"
      : "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100",
    collapsed ? "size-9 justify-center p-0" : "h-8 w-full gap-2 px-2 text-start"
  );
  const content = (
    <>
      <Icon
        className={cx(
          "size-4 shrink-0",
          active
            ? "text-zinc-700 dark:text-zinc-200"
            : "text-zinc-500 dark:text-zinc-400"
        )}
        aria-hidden
      />
      <SidebarCollapsible collapsed={collapsed}>
        <span className="whitespace-nowrap">{label}</span>
      </SidebarCollapsible>
    </>
  );
  const props = {
    className,
    onClick,
    title: collapsed ? label : undefined,
    "aria-label": label,
  };
  return href ? (
    <Link {...props} href={href} aria-current={active ? "page" : undefined}>
      {content}
    </Link>
  ) : (
    <button {...props} type="button">
      {content}
    </button>
  );
}
