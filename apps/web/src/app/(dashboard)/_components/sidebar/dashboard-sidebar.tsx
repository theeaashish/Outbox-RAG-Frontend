"use client";

import { useCallback, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Cancel01Icon,
  Edit02Icon,
  Folder01Icon,
  Logout01Icon,
  Settings01Icon,
  UnfoldMoreIcon,
} from "@hugeicons/core-free-icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  LogoIcon,
  SettingsModal,
  SidebarCollapsible,
  Skeleton,
  ThemeToggle,
  cx,
  useMediaQuery,
} from "@repo/ui";
import { toast } from "sonner";
import { panelSurfaceClassName } from "../panel";

import { useDashboardProjects } from "./sidebar-data-provider";
import { SidebarNavItem, type NavAction } from "./sidebar-nav-item";
import { SidebarProjects } from "./sidebar-projects";
import { QuickSearch } from "./quick-search";
import { DitherAvatar } from "./dither-avatar";
import { RoundedSidebarIcon } from "./rounded-sidebar-icon";
import { useHotkey } from "@/app/(dashboard)/_hooks/use-hotkey";
import {
  newChatPath,
  newProjectPath,
  projectsPath,
} from "@/app/(dashboard)/_lib/project-path";
import { useCurrentUser, useLogout } from "@/features/auth";
import { getUserDisplay } from "@/features/auth/user-display";

const NewChatNavIcon = ({ className }: { className?: string }) => (
  <HugeiconsIcon
    icon={Edit02Icon}
    size={15}
    strokeWidth={1.65}
    className={className}
  />
);
const ProjectsNavIcon = ({ className }: { className?: string }) => (
  <HugeiconsIcon
    icon={Folder01Icon}
    size={15}
    strokeWidth={1.65}
    className={className}
  />
);
const NewProjectNavIcon = ({ className }: { className?: string }) => (
  <HugeiconsIcon
    icon={Add01Icon}
    size={15}
    strokeWidth={1.65}
    className={className}
  />
);
const SettingsNavIcon = ({ className }: { className?: string }) => (
  <HugeiconsIcon
    icon={Settings01Icon}
    size={15}
    strokeWidth={1.65}
    className={className}
  />
);

export interface DashboardSidebarProps {
  mobile?: boolean;
  onClose?: () => void;
  className?: string;
}

export function DashboardSidebar({
  mobile = false,
  onClose,
  className,
}: DashboardSidebarProps) {
  const {
    projects,
    projectsLoading,
    projectsError,
    retryProjects,
    activeSessionId,
    activeProjectId,
    toggleProject,
    openNewChat,
    deleteChat,
    deleteProject,
  } = useDashboardProjects();

  const { user } = useCurrentUser();
  const logoutMutation = useLogout();
  const { name: userName, email: userEmail } = getUserDisplay(user);
  const avatarSeed = userEmail || userName || "outbox";

  const [collapsedState, setCollapsedState] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const pathname = usePathname();
  const [searchActive, setSearchActive] = useState(false);
  const [query, setQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const collapsed = mobile ? false : collapsedState;

  const openSearch = useCallback(() => {
    setCollapsedState(false);
    setSearchActive(true);
  }, []);

  const closeSearch = useCallback(() => {
    setSearchActive(false);
    setQuery("");
  }, []);

  const handleSearchHotkey = useCallback(
    (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']"))
        return;
      event.preventDefault();
      openSearch();
    },
    [openSearch]
  );

  // The desktop instance stays mounted (CSS-hidden) below md, so the hotkey
  // must also be viewport-gated — a bare `!mobile` lets ⌘K move focus into
  // the invisible sidebar on narrow windows. And only the desktop instance
  // binds the hotkey; don't double-bind in the drawer.
  const isDesktopViewport = useMediaQuery("(min-width: 768px)");
  useHotkey(
    { key: "k", metaOrCtrl: true, enabled: !mobile && isDesktopViewport },
    handleSearchHotkey
  );

  const handleNavigateSession = useCallback(() => {
    closeSearch();
    if (mobile) onClose?.();
  }, [mobile, onClose, closeSearch]);

  const handleNewChat = useCallback(
    (projectId: string) => {
      openNewChat(projectId);
      handleNavigateSession();
    },
    [openNewChat, handleNavigateSession]
  );

  const primaryActions: NavAction[] = [
    {
      label: "New chat",
      icon: NewChatNavIcon,
      href: activeProjectId ? newChatPath(activeProjectId) : "/dashboard",
      active: pathname === "/dashboard",
    },
    {
      label: "Projects",
      icon: ProjectsNavIcon,
      href: projectsPath,
      active: pathname === projectsPath,
    },
    {
      label: "New project",
      icon: NewProjectNavIcon,
      href: newProjectPath,
      active: pathname === newProjectPath,
    },
  ];

  const secondaryActions: NavAction[] = [
    {
      label: "Settings",
      icon: SettingsNavIcon,
      onClick: () => setSettingsOpen(true),
    },
  ];

  const handleSignOut = useCallback(async () => {
    try {
      await logoutMutation.mutateAsync();
      window.location.replace("/login");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to sign out"
      );
    }
  }, [logoutMutation]);

  return (
    <aside
      className={cx(
        "flex h-full shrink-0 select-none flex-col justify-between overflow-hidden transition-[width] duration-300 ease-in-out",
        mobile && panelSurfaceClassName,
        collapsed ? "w-14 px-2 py-2.5" : "w-[244px] px-1.5 py-2",
        mobile && "px-3 py-3",
        className
      )}
    >
      <div
        className={cx(
          "flex min-h-0 w-full flex-1 flex-col gap-2 overflow-hidden",
          collapsed && "items-center"
        )}
      >
        <div
          className={cx(
            "flex w-full shrink-0 items-center",
            collapsed ? "flex-col justify-center gap-2" : "justify-between px-1"
          )}
        >
          <div
            className={cx(
              "min-w-0 overflow-hidden",
              collapsed ? "flex w-8 items-center justify-center" : "flex-1"
            )}
          >
            <Link
              href="/dashboard"
              onClick={handleNavigateSession}
              aria-label="Outbox Home"
              className={cx(
                "inline-flex items-center rounded-lg transition-opacity hover:opacity-85",
                collapsed ? "justify-center p-1" : "gap-2 p-0.5"
              )}
            >
              <LogoIcon className="size-[22px] shrink-0" aria-hidden />
              <SidebarCollapsible collapsed={collapsed}>
                <span className="whitespace-nowrap text-[15px] font-semibold tracking-[-0.02em] text-neutral-900 dark:text-neutral-100">
                  Outbox
                </span>
              </SidebarCollapsible>
            </Link>
          </div>

          {mobile ? (
            <button
              type="button"
              aria-label="Close sidebar"
              onClick={onClose}
              className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-black/[0.05] hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.07] dark:hover:text-neutral-100"
            >
              <HugeiconsIcon
                icon={Cancel01Icon}
                size={16}
                strokeWidth={1.7}
                aria-hidden
              />
            </button>
          ) : (
            <button
              type="button"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => {
                closeSearch();
                setCollapsedState((value) => !value);
              }}
              className={cx(
                "flex size-7 cursor-pointer items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-black/[0.05] hover:text-neutral-800 dark:text-neutral-500 dark:hover:bg-white/[0.07] dark:hover:text-neutral-200",
                collapsed && "size-8"
              )}
            >
              <RoundedSidebarIcon
                side="left"
                className="size-[18px] transition-transform duration-200"
              />
            </button>
          )}
        </div>

        <QuickSearch
          collapsed={collapsed}
          active={searchActive}
          query={query}
          inputRef={searchInputRef}
          onActivate={openSearch}
          onClose={closeSearch}
          onQueryChange={setQuery}
        />

        <nav
          aria-label="Primary"
          className={cx(
            "flex w-full shrink-0 flex-col gap-0.5",
            collapsed && "items-center"
          )}
        >
          {primaryActions.map((action) => (
            <SidebarNavItem
              key={action.label}
              {...action}
              onClick={handleNavigateSession}
              collapsed={collapsed}
            />
          ))}
        </nav>

        <div
          className={cx(
            "flex min-h-0 w-full flex-1 flex-col gap-1 pt-2",
            collapsed && "items-center"
          )}
        >
          <SidebarCollapsible collapsed={collapsed} className="shrink-0">
            <span className="block px-2 pb-0.5 text-[12px] font-medium text-neutral-500 dark:text-neutral-400">
              {query.trim() ? "Search results" : "Projects"}
            </span>
          </SidebarCollapsible>

          <div
            className={cx(
              "scrollbar-thin flex min-h-0 w-full flex-1 flex-col gap-0.5 overflow-y-auto pb-2",
              collapsed && "items-center"
            )}
          >
            {!collapsed && projectsLoading && (
              <div
                role="status"
                aria-label="Loading projects"
                className="flex flex-col gap-1 px-2 py-1"
              >
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex h-7 items-center gap-2">
                    <Skeleton className="size-4 shrink-0 rounded-sm" />
                    <Skeleton
                      className={cx(
                        "h-3 rounded",
                        i === 1 ? "w-28" : i === 2 ? "w-24" : "w-20"
                      )}
                    />
                  </div>
                ))}
              </div>
            )}
            {!collapsed && projectsError && (
              <div
                role="alert"
                className="mx-1 flex items-start justify-between gap-2 rounded-lg bg-rose-500/[0.08] px-2.5 py-2 dark:bg-rose-500/[0.12]"
              >
                <p className="min-w-0 flex-1 text-xs text-rose-700 dark:text-rose-300">
                  {projectsError.message}
                </p>
                <button
                  type="button"
                  onClick={retryProjects}
                  className="shrink-0 cursor-pointer text-xs font-medium text-neutral-900 underline underline-offset-2 dark:text-neutral-100"
                >
                  Retry
                </button>
              </div>
            )}
            {!projectsLoading && !projectsError && (
              <SidebarProjects
                projects={projects}
                query={query.trim()}
                collapsed={collapsed}
                activeProjectId={activeProjectId}
                activeSessionId={activeSessionId}
                onToggle={toggleProject}
                onNewChat={handleNewChat}
                onNavigateSession={handleNavigateSession}
                onDeleteSession={deleteChat}
                onDeleteProject={deleteProject}
              />
            )}
          </div>
        </div>
      </div>

      <div
        className={cx(
          "flex shrink-0 flex-col gap-1.5 pt-2",
          collapsed ? "w-full items-center" : "w-full"
        )}
      >
        <nav
          aria-label="Secondary"
          className={cx(
            "flex w-full flex-col gap-0.5",
            collapsed && "items-center"
          )}
        >
          {secondaryActions.map((action) => (
            <SidebarNavItem
              key={action.label}
              {...action}
              collapsed={collapsed}
            />
          ))}
        </nav>

        <ThemeToggle
          collapsed={collapsed}
          appearance={collapsed ? undefined : "sidebar-segmented"}
          className={collapsed ? undefined : "mx-1"}
        />

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                aria-label={userName}
                title={collapsed ? userName : undefined}
                className={cx(
                  "flex cursor-pointer items-center overflow-hidden outline-none transition-colors",
                  "focus-visible:ring-1 focus-visible:ring-neutral-400/60",
                  collapsed
                    ? "size-8.5 justify-center rounded-full hover:opacity-90"
                    : "w-full justify-between gap-2 rounded-[10px] px-2 py-1.5 hover:bg-black/[0.045] dark:hover:bg-white/[0.06]"
                )}
              >
                <span
                  className={cx(
                    "flex min-w-0 items-center",
                    collapsed ? "justify-center" : "gap-2.5"
                  )}
                >
                  <DitherAvatar seed={avatarSeed} size={24} />
                  <SidebarCollapsible collapsed={collapsed}>
                    <span className="flex min-w-0 flex-col items-start text-start">
                      <span className="max-w-36 truncate text-[13px] font-medium text-neutral-900 dark:text-neutral-100">
                        {userName}
                      </span>
                    </span>
                  </SidebarCollapsible>
                </span>
                <SidebarCollapsible collapsed={collapsed}>
                  <HugeiconsIcon
                    icon={UnfoldMoreIcon}
                    size={14}
                    strokeWidth={1.65}
                    className="shrink-0 text-neutral-400 dark:text-neutral-500"
                    aria-hidden
                  />
                </SidebarCollapsible>
              </button>
            }
          />
          <DropdownMenuContent
            align="end"
            side={mobile || !isDesktopViewport ? "top" : "right"}
            sideOffset={8}
            className="w-56 min-w-52 rounded-xl border border-black/[0.08] bg-white p-1.5 shadow-lg dark:border-white/[0.08] dark:bg-[#1a1a1a]"
          >
            <div className="px-2 py-1.5">
              <p className="truncate text-[13px] font-medium text-neutral-900 dark:text-neutral-100">
                {userName}
              </p>
              {userEmail && (
                <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                  {userEmail}
                </p>
              )}
            </div>
            <DropdownMenuSeparator className="my-1 bg-black/[0.06] dark:bg-white/[0.07]" />
            <DropdownMenuItem
              onClick={() => setSettingsOpen(true)}
              className="cursor-pointer gap-2 rounded-lg text-[13px] text-neutral-700 focus:bg-black/[0.05] dark:text-neutral-300 dark:focus:bg-white/[0.07]"
            >
              <HugeiconsIcon
                icon={Settings01Icon}
                size={14}
                strokeWidth={1.65}
                aria-hidden
              />
              <span>Settings</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              disabled={logoutMutation.isPending}
              onClick={() => void handleSignOut()}
              className="cursor-pointer gap-2 rounded-lg text-[13px] text-rose-600 focus:bg-rose-500/[0.08] focus:text-rose-700 dark:text-rose-400 dark:focus:bg-rose-500/[0.14] dark:focus:text-rose-300"
            >
              <HugeiconsIcon
                icon={Logout01Icon}
                size={14}
                strokeWidth={1.65}
                aria-hidden
              />
              <span>
                {logoutMutation.isPending ? "Signing out..." : "Sign out"}
              </span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </aside>
  );
}
