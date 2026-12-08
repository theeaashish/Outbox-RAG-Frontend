"use client";

import Link from "next/link";
import {
  RiArrowDownSLine,
  RiDashboardLine,
  RiLogoutBoxRLine,
} from "@remixicon/react";
import {
  BoardAvatar,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  buttonVariants,
  cn,
} from "@repo/ui";
import { toast } from "sonner";
import { useLogout } from "@/features/auth/hooks";
import type { User } from "@/features/auth/types";
import { getUserDisplay } from "@/features/auth/user-display";

export function AccountMenu({
  user,
  overSky,
}: {
  user: User;
  overSky: boolean;
}) {
  const { name, email, initials } = getUserDisplay(user);
  const logout = useLogout();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Account menu for ${name}`}
        className={cn(
          buttonVariants({ size: "lg", variant: "ghost" }),
          "h-10 min-w-10 gap-2 rounded-lg border-0 px-2 text-[13.5px] transition-colors focus-visible:ring-ring/70 motion-reduce:transition-none md:h-8",
          overSky &&
            "text-[#1d1d1f]/85 hover:bg-black/6 hover:text-[#1d1d1f] aria-expanded:bg-black/6 dark:text-white/90 dark:hover:bg-white/12 dark:hover:text-white dark:focus-visible:ring-white/65 dark:aria-expanded:bg-white/12 dark:aria-expanded:text-white"
        )}
      >
        <BoardAvatar
          size="sm"
          initials={initials}
          className={
            overSky
              ? "bg-black/10 text-[#1d1d1f] dark:bg-white/18 dark:text-white"
              : "bg-muted text-foreground"
          }
          aria-hidden
        />
        <RiArrowDownSLine
          className="hidden size-3.5 opacity-60 sm:block"
          aria-hidden
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-56 rounded-xl shadow-lg ring-0 motion-reduce:animate-none"
      >
        <div className="p-2">
          <p className="text-sm font-medium wrap-anywhere">{name}</p>
          <p className="text-xs wrap-anywhere text-muted-foreground">{email}</p>
        </div>
        <DropdownMenuItem
          className="min-h-10 cursor-pointer rounded-lg text-sm md:min-h-9"
          render={<Link href="/dashboard" />}
        >
          <RiDashboardLine className="size-4" aria-hidden />
          Dashboard
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          className="min-h-10 cursor-pointer rounded-lg text-sm md:min-h-9"
          disabled={logout.isPending}
          closeOnClick={false}
          onClick={() =>
            logout.mutate(undefined, {
              onSuccess: () => window.location.replace("/login"),
              onError: (error) =>
                toast.error(`Couldn’t sign out. ${error.message}`),
            })
          }
        >
          <RiLogoutBoxRLine className="size-4" aria-hidden />
          {logout.isPending ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
