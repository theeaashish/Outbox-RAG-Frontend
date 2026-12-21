"use client";

import { useEffect, type ComponentProps, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Button, Logo, useScroll, cn, ThemeIconButton } from "@repo/ui";
import { useCurrentUser } from "@/features/auth/hooks";
import { MobileNav } from "./mobile-nav";
import { navLinks, type NavItem } from "./nav-links";

const AccountMenu = dynamic(() =>
  import("./account-menu").then((module) => module.AccountMenu)
);

export type { NavItem };

export interface HeaderProps extends ComponentProps<"header"> {
  links?: NavItem[];
  logoHref?: string;
  logo?: ReactNode;
  actions?: ReactNode;
  overlay?: boolean;
}

export function Header({
  links = navLinks,
  logoHref = "/",
  logo,
  actions,
  overlay = false,
  className,
  ...props
}: HeaderProps) {
  const scrolled = useScroll(48, 20);
  const isOverSky = overlay && !scrolled;
  const isFloatingBar = overlay && scrolled;
  const auth = useCurrentUser();
  const showGuestActions = auth.isAnonymous || (auth.isError && !auth.user);

  useEffect(() => {
    if (!overlay) return;
    if (window.location.hash) return;
    // Clear slight browser-restored offsets near the top on bare-page refreshes
    // so the initial hero screen keeps the transparent sky navbar.
    if (window.scrollY > 0 && window.scrollY < 200) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [overlay]);

  const defaultActions = (
    <>
      <Button
        size="sm"
        variant="outline"
        className={cn(
          "h-7 rounded-lg px-3 text-xs font-medium shadow-xs transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97]",
          isOverSky
            ? "border-black/12 bg-white/60 text-[#1d1d1f] backdrop-blur-sm hover:border-black/20 hover:bg-white/80 hover:text-[#1d1d1f] dark:border-white/25 dark:bg-white/10 dark:text-white dark:hover:border-white/40 dark:hover:bg-white/18 dark:hover:text-white"
            : "border-zinc-200 bg-white text-zinc-900 hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
        )}
        render={<Link href="/login" prefetch={false} />}
        nativeButton={false}
      >
        Sign In
      </Button>
      <Button
        size="sm"
        className="h-7 rounded-lg px-3 text-xs font-medium transition-[background-color,box-shadow,transform] duration-150 ease-out active:scale-[0.97]"
        render={<Link href="/register" prefetch={false} />}
        nativeButton={false}
      >
        Get Started
      </Button>
    </>
  );

  return (
    <header
      className={cn(
        overlay
          ? "pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 transition-[padding] duration-250 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none sm:px-6"
          : "sticky top-0 z-50 w-full border-b border-transparent transition-colors duration-150 ease-out motion-reduce:transition-none",
        isFloatingBar && "pt-3",
        !overlay &&
          scrolled &&
          "border-border bg-white/90 backdrop-blur-md supports-backdrop-filter:bg-white/80 dark:bg-zinc-950/90 dark:supports-backdrop-filter:bg-zinc-950/80",
        className
      )}
      {...props}
    >
      <nav
        className={cn(
          "mx-auto flex w-full items-center justify-between border border-transparent transition-[max-width,height,padding,background-color,border-radius,box-shadow] duration-250 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none",
          overlay && "pointer-events-auto",
          isFloatingBar
            ? "h-11 max-w-3xl gap-4 rounded-xl bg-white/86 px-2.5 shadow-[0_0_0_1px_oklch(0_0_0/0.07),0_8px_24px_-4px_oklch(0_0_0/0.08),0_2px_6px_-1px_oklch(0_0_0/0.04)] backdrop-blur-xl supports-backdrop-filter:bg-white/78 sm:px-3 dark:bg-zinc-900/86 dark:shadow-[0_0_0_1px_oklch(1_0_0/0.11),0_10px_28px_-4px_oklch(0_0_0/0.45),0_2px_6px_-1px_oklch(0_0_0/0.25)] dark:supports-backdrop-filter:bg-zinc-900/78"
            : "h-14 max-w-265 rounded-none px-4 sm:px-6"
        )}
      >
        {/* Left: Brand Logo */}
        <div
          className={cn(
            "flex items-center justify-start",
            !isFloatingBar && "flex-1"
          )}
        >
          <Link
            className={cn(
              "inline-flex items-center rounded-lg p-1.5 transition-colors duration-150 ease-out",
              isOverSky
                ? "hover:bg-black/6 dark:hover:bg-white/12"
                : "hover:bg-muted dark:hover:bg-muted/50"
            )}
            href={logoHref}
            aria-label="Home"
          >
            {logo ?? (
              <Logo
                iconClassName={
                  isOverSky
                    ? "rounded-[6px] ring-1 ring-black/10 dark:ring-white/30"
                    : undefined
                }
                textClassName={
                  isOverSky ? "text-[#1d1d1f] dark:text-white" : undefined
                }
              />
            )}
          </Link>
        </div>

        {/* Center: Navigation Links */}
        <div className="hidden items-center justify-center gap-1 md:flex">
          {links.map((link) => (
            <Button
              key={link.label}
              size="lg"
              variant="ghost"
              className={cn(
                "h-8 rounded-lg px-2.5 text-[13.5px] font-medium transition-colors duration-150 ease-out",
                isOverSky
                  ? "text-[#1d1d1f]/85 hover:bg-black/6 hover:text-[#1d1d1f] dark:text-white/90 dark:hover:bg-white/12 dark:hover:text-white"
                  : "text-zinc-600 hover:bg-accent-50 hover:text-accent-600 dark:text-zinc-300 dark:hover:bg-accent-950/60 dark:hover:text-accent-300"
              )}
              render={<Link href={link.href} />}
              nativeButton={false}
            >
              {link.label}
            </Button>
          ))}
        </div>

        {/* Right: Actions and Mobile menu */}
        <div
          className={cn(
            "flex items-center justify-end gap-1.5 sm:gap-2",
            !isFloatingBar && "flex-1"
          )}
        >
          {actions == null && auth.user && (
            <>
              <AccountMenu user={auth.user} overSky={isOverSky} />
              <Button
                size="sm"
                render={<Link href="/dashboard" />}
                nativeButton={false}
              >
                Dashboard
              </Button>
            </>
          )}
          <div className="hidden items-center gap-2 md:flex">
            {actions ?? (showGuestActions && defaultActions)}
            <ThemeIconButton
              className={
                isOverSky
                  ? "text-[#1d1d1f]/85 hover:bg-black/6 hover:text-[#1d1d1f] dark:text-white/90 dark:hover:bg-white/12 dark:hover:text-white"
                  : undefined
              }
            />
          </div>
          <ThemeIconButton
            className={cn(
              "md:hidden",
              isOverSky &&
                "text-[#1d1d1f]/85 hover:bg-black/6 hover:text-[#1d1d1f] dark:text-white/90 dark:hover:bg-white/12 dark:hover:text-white"
            )}
          />
          <MobileNav
            links={links}
            actions={actions}
            showGuestActions={showGuestActions}
            overSky={isOverSky}
          />
        </div>
      </nav>
    </header>
  );
}
