"use client";

import { useEffect, useCallback, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  RiAddLine,
  RiCloseLine,
  RiExpandUpDownLine,
  RiLogoutBoxRLine,
  RiFolder6Line,
  RiEditBoxLine,
  RiSettings4Line,
  RiSideBarFill,
} from "@remixicon/react";
import {
  BoardAvatar,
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
import { filterProjects } from "./sidebar-data";
import { useDashboardProjects } from "./sidebar-data-provider";
import { SidebarNavItem, type NavAction } from "./sidebar-nav-item";
import { ProjectNode } from "./project-node";
import { QuickSearch } from "./quick-search";
import { useHotkey } from "@/app/(dashboard)/_hooks/use-hotkey";
import {
  newChatPath,
  newProjectPath,
  projectsPath,
} from "@/app/(dashboard)/_lib/project-path";
import { useCurrentUser, useLogout } from "@/features/auth";
import { getUserDisplay } from "@/features/auth/user-display";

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
    setSearching,
    toggleProject,
    openNewChat,
    deleteChat,
    deleteProject,
  } = useDashboardProjects();

  const { user } = useCurrentUser();
  const logoutMutation = useLogout();
  const {
    name: userName,
    email: userEmail,
    initials: userInitials,
  } = getUserDisplay(user);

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

  const hasQuery = Boolean(query.trim());
  useEffect(() => {
    if (!hasQuery) return;
    setSearching(true);
    return () => setSearching(false);
  }, [hasQuery, setSearching]);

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

  const visibleProjects = useMemo(
    () => filterProjects(projects, query),
    [projects, query]
  );

  const primaryActions: NavAction[] = [
    {
      label: "New chat",
      icon: RiEditBoxLine,
      href: activeProjectId ? newChatPath(activeProjectId) : "/dashboard",
      active: pathname === "/dashboard",
    },
    {
      label: "Projects",
      icon: RiFolder6Line,
      href: projectsPath,
      active: pathname === projectsPath,
    },
    {
      label: "New project",
      icon: RiAddLine,
      href: newProjectPath,
      active: pathname === newProjectPath,
    },
  ];

  const secondaryActions: NavAction[] = [
    {
      label: "Settings",
      icon: RiSettings4Line,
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
        collapsed ? "w-15 px-2.75 py-3" : "w-63 px-1 py-2",
        mobile && "px-3",
        className
      )}
    >
      <div
        className={cx(
          "flex min-h-0 w-full flex-1 flex-col gap-2.5 overflow-hidden",
          collapsed && "items-center"
        )}
      >
        <div
          className={cx(
            "flex w-full shrink-0 items-center",
            collapsed ? "flex-col justify-center gap-2.5" : "justify-between"
          )}
        >
          <div
            className={cx(
              "min-w-0 overflow-hidden",
              collapsed ? "flex w-9 items-center justify-center" : "flex-1"
            )}
          >
            <Link
              href="/dashboard"
              onClick={handleNavigateSession}
              aria-label="Outbox Home"
              className={cx(
                "inline-flex items-center rounded-lg transition-colors hover:opacity-90",
                collapsed ? "justify-center p-1" : "gap-2 px-1 py-0.5"
              )}
            >
              <LogoIcon className="size-6 shrink-0" aria-hidden />
              <SidebarCollapsible collapsed={collapsed}>
                <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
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
              className="cursor-pointer text-zinc-500 transition-colors hover:text-zinc-800 dark:hover:text-zinc-200"
            >
              <RiCloseLine className="size-5" aria-hidden />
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
                "cursor-pointer text-zinc-400 transition-colors hover:text-zinc-700 dark:hover:text-zinc-200",
                collapsed && "flex size-9 items-center justify-center"
              )}
            >
              <RiSideBarFill
                className={cx(
                  "size-5 transition-transform duration-300 ease-in-out",
                  !collapsed && "-scale-x-100"
                )}
                aria-hidden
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
            "flex min-h-0 w-full flex-1 flex-col gap-1 pt-1",
            collapsed && "items-center"
          )}
        >
          <SidebarCollapsible collapsed={collapsed} className="shrink-0">
            <span className="px-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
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
                className="mx-1 flex items-start justify-between gap-2 rounded-lg border border-rose-200/80 bg-rose-50/70 px-2.5 py-2 dark:border-rose-900/50 dark:bg-rose-950/30"
              >
                <p className="min-w-0 flex-1 text-xs text-rose-700 dark:text-rose-300">
                  {projectsError.message}
                </p>
                <button
                  type="button"
                  onClick={retryProjects}
                  className="shrink-0 cursor-pointer text-xs font-medium text-accent-600 underline underline-offset-2 hover:text-accent-700 dark:text-accent-400 dark:hover:text-accent-300"
                >
                  Retry
                </button>
              </div>
            )}
            {!projectsLoading &&
              !projectsError &&
              visibleProjects.map((project) => (
                <ProjectNode
                  key={project.id}
                  project={project}
                  query={query.trim()}
                  collapsed={collapsed}
                  activeSessionId={activeSessionId}
                  onToggle={toggleProject}
                  onNewChat={handleNewChat}
                  onNavigateSession={handleNavigateSession}
                  onDeleteSession={deleteChat}
                  onDeleteProject={deleteProject}
                />
              ))}
            {!collapsed &&
              !projectsLoading &&
              !projectsError &&
              visibleProjects.length === 0 && (
                <p className="px-2 py-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {projects.length === 0
                    ? "No projects yet."
                    : "No matching projects or chats."}
                </p>
              )}
          </div>
        </div>
      </div>

      <div
        className={cx(
          "flex shrink-0 flex-col gap-2.5 pt-2.5",
          !collapsed && "border-t border-zinc-200/70 dark:border-zinc-800/70",
          collapsed ? "w-full items-center" : "w-full"
        )}
      >
        <ThemeToggle
          collapsed={collapsed}
          appearance={collapsed ? undefined : "sidebar-segmented"}
        />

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

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                aria-label={userName}
                title={collapsed ? userName : undefined}
                className={cx(
                  "flex cursor-pointer items-center overflow-hidden outline-none transition-colors",
                  "focus-visible:ring-2 focus-visible:ring-accent-500/60 focus-visible:ring-offset-2",
                  collapsed
                    ? "size-9 justify-center rounded-full"
                    : "w-full justify-between gap-2 rounded-xl bg-zinc-100/80 px-2.5 py-2 hover:bg-zinc-200/60 dark:bg-zinc-800/60 dark:hover:bg-zinc-800"
                )}
              >
                <span
                  className={cx(
                    "flex min-w-0 items-center",
                    collapsed ? "justify-center" : "gap-2.5"
                  )}
                >
                  <BoardAvatar
                    size="md"
                    color="blue"
                    initials={userInitials}
                    className="bg-linear-to-b from-accent-500 to-accent-600 text-xs font-semibold text-white"
                  />
                  <SidebarCollapsible collapsed={collapsed}>
                    <span className="flex min-w-0 flex-col items-start text-start">
                      <span className="max-w-36 truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                        {userName}
                      </span>
                      {userEmail && (
                        <span className="max-w-36 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                          {userEmail}
                        </span>
                      )}
                    </span>
                  </SidebarCollapsible>
                </span>
                <SidebarCollapsible collapsed={collapsed}>
                  <RiExpandUpDownLine
                    className="size-4 shrink-0 text-zinc-400"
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
            className="w-56 min-w-52 rounded-xl border border-zinc-200/80 bg-white p-1.5 shadow-lg dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="px-2 py-1.5">
              <p className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                {userName}
              </p>
              {userEmail && (
                <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                  {userEmail}
                </p>
              )}
            </div>
            <DropdownMenuSeparator className="my-1" />
            <DropdownMenuItem
              onClick={() => setSettingsOpen(true)}
              className="cursor-pointer gap-2 rounded-lg text-xs text-zinc-700 focus:bg-zinc-100 dark:text-zinc-300 dark:focus:bg-zinc-800"
            >
              <RiSettings4Line className="size-3.5" aria-hidden />
              <span>Settings</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              disabled={logoutMutation.isPending}
              onClick={() => void handleSignOut()}
              className="cursor-pointer gap-2 rounded-lg text-xs text-red-600 focus:bg-red-50 focus:text-red-700 dark:focus:bg-red-950/50 dark:focus:text-red-400"
            >
              <RiLogoutBoxRLine className="size-3.5" aria-hidden />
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
