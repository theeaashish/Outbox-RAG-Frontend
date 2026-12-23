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
    "flex shrink-0 cursor-pointer items-center rounded-[8px] text-[13px] outline-none transition-colors focus-visible:ring-1 focus-visible:ring-neutral-400/50",
    active
      ? "bg-black/[0.06] font-medium text-neutral-950 dark:bg-white/[0.08] dark:text-neutral-50"
      : "font-normal text-neutral-700 hover:bg-black/[0.04] hover:text-neutral-950 dark:text-neutral-300 dark:hover:bg-white/[0.055] dark:hover:text-neutral-50",
    collapsed
      ? "size-8.5 justify-center p-0"
      : "h-[30px] w-full gap-2 px-2 text-start"
  );
  const content = (
    <>
      <Icon
        className={cx(
          "size-4 shrink-0",
          active
            ? "text-neutral-900 dark:text-neutral-100"
            : "text-neutral-500 dark:text-neutral-400"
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
