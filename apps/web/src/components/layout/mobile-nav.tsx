"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Menu01Icon } from "@hugeicons/core-free-icons";
import { Button, Portal, PortalBackdrop, cn } from "@repo/ui";
import { navLinks, type NavItem } from "./nav-links";

export interface MobileNavProps {
  links?: NavItem[];
  actions?: ReactNode;
  showGuestActions?: boolean;
  overSky?: boolean;
  className?: string;
}

export function MobileNav({
  links = navLinks,
  actions,
  showGuestActions = true,
  overSky = false,
  className,
}: MobileNavProps) {
  const [open, setOpen] = useState(false);

  // Close menu on Escape key
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  const defaultActions = (
    <>
      <Button
        className="w-full rounded-lg border-zinc-200 bg-white text-xs font-medium text-zinc-900 shadow-xs hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
        variant="outline"
        render={
          <Link href="/login" prefetch={false} onClick={() => setOpen(false)} />
        }
        nativeButton={false}
      >
        Sign In
      </Button>
      <Button
        className="w-full rounded-lg text-xs font-medium"
        render={
          <Link
            href="/register"
            prefetch={false}
            onClick={() => setOpen(false)}
          />
        }
        nativeButton={false}
      >
        Get Started
      </Button>
    </>
  );

  return (
    <div className={cn("md:hidden", className)}>
      <Button
        aria-controls="mobile-menu"
        aria-expanded={open}
        aria-label="Toggle navigation menu"
        className={cn(
          "md:hidden",
          overSky &&
            "border-black/12 bg-white/60 text-[#1d1d1f] backdrop-blur-sm hover:border-black/20 hover:bg-white/80 hover:text-[#1d1d1f] dark:border-white/25 dark:bg-white/10 dark:text-white dark:hover:border-white/40 dark:hover:bg-white/18 dark:hover:text-white"
        )}
        onClick={() => setOpen((prev) => !prev)}
        size="icon"
        variant="outline"
      >
        <HugeiconsIcon
          icon={open ? Cancel01Icon : Menu01Icon}
          strokeWidth={2}
          className="size-4.5"
        />
      </Button>

      {open && (
        <Portal className="top-14" id="mobile-menu">
          <PortalBackdrop onClick={() => setOpen(false)} />
          <div
            className={cn(
              "data-[slot=open]:zoom-in-97 ease-out data-[slot=open]:animate-in",
              "size-full p-4"
            )}
            data-slot={open ? "open" : "closed"}
          >
            <div className="grid gap-y-2">
              {links.map((link) => (
                <Button
                  key={link.label}
                  className="justify-start"
                  variant="ghost"
                  render={
                    <Link href={link.href} onClick={() => setOpen(false)} />
                  }
                  nativeButton={false}
                >
                  {link.label}
                </Button>
              ))}
            </div>

            {(actions != null || showGuestActions) && (
              <div className="mt-12 flex flex-col gap-2">
                {actions ?? defaultActions}
              </div>
            )}
          </div>
        </Portal>
      )}
    </div>
  );
}
