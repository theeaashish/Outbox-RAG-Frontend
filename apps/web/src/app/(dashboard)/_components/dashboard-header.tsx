"use client";

import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon, Menu01Icon } from "@hugeicons/core-free-icons";
import { cx } from "@repo/ui";
import { useDashboardShell } from "./dashboard-shell";

export interface BreadcrumbItem {
  label: string;
  icon?: ReactNode;
  current?: boolean;
  href?: string;
}

const actionButtonClassName =
  "flex size-7 cursor-pointer items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-black/[0.05] hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.07] dark:hover:text-neutral-100";

export function HeaderAction({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={actionButtonClassName}
    >
      {children}
    </button>
  );
}

export interface DashboardHeaderProps {
  items: BreadcrumbItem[];
  actions?: ReactNode;
  /** Overrides the shell's mobile drawer behaviour (useful in previews/tests). */
  onMobileMenuOpen?: () => void;
  className?: string;
}

export function DashboardHeader({
  items,
  actions,
  onMobileMenuOpen,
  className,
}: DashboardHeaderProps) {
  const shell = useDashboardShell();
  const handleOpenMobileMenu = onMobileMenuOpen ?? shell?.openMobileSidebar;

  return (
    <header
      className={cx(
        "flex min-h-11 w-full shrink-0 select-none items-center justify-between gap-2 px-4 text-[13px]",
        className
      )}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        {handleOpenMobileMenu && (
          <button
            type="button"
            onClick={handleOpenMobileMenu}
            aria-label="Open sidebar"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-neutral-600 hover:bg-black/[0.05] hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-white/[0.07] dark:hover:text-neutral-100 md:hidden"
          >
            <HugeiconsIcon
              icon={Menu01Icon}
              size={18}
              strokeWidth={1.65}
              aria-hidden
            />
          </button>
        )}

        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-1.5 text-neutral-500 dark:text-neutral-400"
        >
          {items.map((item, index) => (
            <Fragment key={`${index}-${item.label}`}>
              {index > 0 && (
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={13}
                  strokeWidth={1.7}
                  className="shrink-0 text-neutral-400 dark:text-neutral-500 rtl:rotate-180"
                  aria-hidden
                />
              )}
              <span
                aria-current={item.current ? "page" : undefined}
                className={cx(
                  "flex min-w-0 items-center gap-1.5 truncate",
                  item.current
                    ? "font-medium text-neutral-900 dark:text-neutral-100"
                    : "font-normal text-neutral-600 dark:text-neutral-400"
                )}
              >
                {item.icon && (
                  <span className="flex size-4 shrink-0 items-center justify-center">
                    {item.icon}
                  </span>
                )}
                {item.href ? (
                  <Link
                    href={item.href}
                    title={item.label}
                    className="truncate transition-colors hover:text-neutral-900 dark:hover:text-neutral-100"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <span className="truncate" title={item.label}>
                    {item.label}
                  </span>
                )}
              </span>
            </Fragment>
          ))}
        </nav>
      </div>

      {actions && (
        <div className="flex shrink-0 items-center gap-1">{actions}</div>
      )}
    </header>
  );
}
