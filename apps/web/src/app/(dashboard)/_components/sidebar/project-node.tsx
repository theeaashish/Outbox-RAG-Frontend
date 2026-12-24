"use client";

import { memo, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowUpRight01Icon,
  Delete02Icon,
  Folder01Icon,
  FolderOpenIcon,
  MoreHorizontalIcon,
} from "@hugeicons/core-free-icons";

import {
  ActionDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Skeleton,
  cx,
} from "@repo/ui";

import { projectPath } from "@/app/(dashboard)/_lib/project-path";
import {
  useConversation,
  useProjectConversations,
} from "@/features/conversations";
import { toSession, type ChatSession, type ProjectItem } from "./sidebar-data";

interface SessionRowProps {
  session: ChatSession;
  selected: boolean;
  onNavigate?: () => void;
  projectId: string;
  onDelete: (projectId: string, sessionId: string) => void;
}

function SessionRow({
  session,
  selected,
  onNavigate,
  onDelete,
  projectId,
}: SessionRowProps) {
  const href = session.href;
  if (!href) return null;

  return (
    <div className="group/chat relative flex items-center">
      <Link
        href={href}
        onClick={onNavigate}
        aria-current={selected ? "page" : undefined}
        className={cx(
          "flex h-[28px] w-full cursor-pointer items-center justify-between rounded-[7px] px-2 text-start text-[12.5px] outline-none transition-colors focus-visible:ring-1 focus-visible:ring-border-focus-ring",
          selected
            ? "bg-linear-to-b from-accent-500 to-accent-600 font-medium text-white shadow-nav-selected"
            : "text-neutral-600 hover:bg-black/[0.04] hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-white/[0.05] dark:hover:text-neutral-100"
        )}
      >
        <span
          title={session.title}
          className="block min-w-0 flex-1 truncate pe-1 text-start"
        >
          {session.title}
        </span>
        <span
          className={cx(
            "min-w-5 shrink-0 text-end text-[11px] tabular-nums transition-opacity duration-150 max-md:opacity-0 group-focus-within/chat:opacity-0 group-hover/chat:opacity-0",
            selected
              ? "font-medium text-white/80"
              : "text-neutral-400 dark:text-neutral-500"
          )}
        >
          {session.time}
        </span>
      </Link>

      <div className="absolute inset-y-0 end-1 flex items-center transition-opacity duration-150 md:pointer-events-none md:opacity-0 group-focus-within/chat:pointer-events-auto group-focus-within/chat:opacity-100 group-hover/chat:pointer-events-auto group-hover/chat:opacity-100">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                aria-label={`Options for ${session.title}`}
                className={cx(
                  "flex size-5 cursor-pointer items-center justify-center rounded-md transition-colors",
                  selected
                    ? "text-white/85 hover:bg-white/20 hover:text-white"
                    : "text-neutral-500 hover:bg-black/[0.07] hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.1] dark:hover:text-neutral-100"
                )}
              >
                <HugeiconsIcon
                  icon={MoreHorizontalIcon}
                  size={14}
                  strokeWidth={1.7}
                  aria-hidden
                />
              </button>
            }
          />
          <DropdownMenuContent
            align="end"
            side="right"
            className="min-w-34 rounded-xl border border-black/[0.08] bg-white p-1 shadow-lg dark:border-white/[0.08] dark:bg-[#1a1a1a]"
          >
            <DropdownMenuItem
              variant="destructive"
              onClick={() => onDelete(projectId, session.id)}
              className="cursor-pointer gap-2 rounded-lg text-xs text-rose-600 focus:bg-rose-500/[0.08] focus:text-rose-700 dark:text-rose-400 dark:focus:bg-rose-500/[0.14] dark:focus:text-rose-300"
            >
              <HugeiconsIcon
                icon={Delete02Icon}
                size={14}
                strokeWidth={1.65}
                aria-hidden
              />
              <span>Delete chat</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

interface ProjectNodeProps {
  selected: boolean;
  expanded: boolean;
  project: ProjectItem;
  query: string;
  collapsed: boolean;
  activeSessionId: string | null;
  onToggle: (projectId: string) => void;
  onNewChat: (projectId: string) => void;
  onNavigateSession?: () => void;
  onDeleteSession: (projectId: string, sessionId: string) => void;
  onDeleteProject?: (projectId: string) => Promise<void>;
}

export const ProjectNode = memo(function ProjectNode({
  selected,
  expanded: folderOpen,
  project,
  query,
  collapsed,
  activeSessionId,
  onToggle,
  onNewChat,
  onNavigateSession,
  onDeleteSession,
  onDeleteProject,
}: ProjectNodeProps) {
  const href = projectPath(project.id);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const sessions = project.sessions ?? [];
  const expanded = query ? sessions.length > 0 : folderOpen;

  const folderIcon = expanded ? FolderOpenIcon : Folder01Icon;

  const handleDelete = async () => {
    if (!onDeleteProject) return;
    try {
      setIsDeleting(true);
      await onDeleteProject(project.id);
      setDeleteDialogOpen(false);
    } catch {
      // Handled in provider toast
    }
    setIsDeleting(false);
  };

  return (
    <div
      className={cx(
        "group/project flex shrink-0 flex-col",
        collapsed && "items-center"
      )}
    >
      <div
        className={cx(
          "relative flex items-center",
          collapsed && "justify-center"
        )}
      >
        {collapsed ? (
          <Link
            href={href}
            onClick={onNavigateSession}
            aria-current={selected ? "page" : undefined}
            title={project.name}
            aria-label={project.name}
            className={cx(
              "flex size-8.5 items-center justify-center rounded-[8px] text-neutral-500 outline-none transition-colors hover:bg-black/[0.045] hover:text-neutral-950 focus-visible:ring-1 focus-visible:ring-neutral-400/50 dark:text-neutral-400 dark:hover:bg-white/[0.06] dark:hover:text-neutral-50",
              selected &&
                "bg-black/[0.065] text-neutral-950 dark:bg-white/[0.085] dark:text-neutral-50"
            )}
          >
            <HugeiconsIcon
              icon={folderIcon}
              size={15}
              strokeWidth={1.65}
              aria-hidden
            />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => onToggle(project.id)}
            aria-expanded={expanded}
            title={project.name}
            className={cx(
              "flex h-[30px] w-full cursor-pointer items-center gap-2 rounded-[8px] ps-2 pe-2 text-start text-[13px] outline-none transition-colors focus-visible:ring-1 focus-visible:ring-neutral-400/50 group-focus-within/project:pe-17 group-hover/project:pe-17 max-md:pe-17",
              selected
                ? "bg-black/[0.06] font-medium text-neutral-950 dark:bg-white/[0.08] dark:text-neutral-50"
                : "font-normal text-neutral-700 hover:bg-black/[0.04] hover:text-neutral-950 dark:text-neutral-300 dark:hover:bg-white/[0.055] dark:hover:text-neutral-50"
            )}
          >
            <HugeiconsIcon
              icon={folderIcon}
              size={15}
              strokeWidth={1.65}
              className={cx(
                "shrink-0",
                selected || expanded
                  ? "text-neutral-800 dark:text-neutral-200"
                  : "text-neutral-500 dark:text-neutral-400"
              )}
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate">{project.name}</span>
          </button>
        )}

        {!collapsed && (
          <div className="absolute end-1 top-1/2 flex -translate-y-1/2 items-center gap-0.5 transition-opacity duration-150 md:pointer-events-none md:opacity-0 group-focus-within/project:pointer-events-auto group-focus-within/project:opacity-100 group-hover/project:pointer-events-auto group-hover/project:opacity-100">
            <Link
              href={href}
              onClick={onNavigateSession}
              aria-label={`Open ${project.name}`}
              title="Open project"
              className="flex size-5 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-black/[0.06] hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.08] dark:hover:text-neutral-100"
            >
              <HugeiconsIcon
                icon={ArrowUpRight01Icon}
                size={13}
                strokeWidth={1.7}
                aria-hidden
              />
            </Link>
            <button
              type="button"
              aria-label={`New chat in ${project.name}`}
              title="New chat"
              onClick={() => onNewChat(project.id)}
              className="flex size-5 cursor-pointer items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-black/[0.06] hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.08] dark:hover:text-neutral-100"
            >
              <HugeiconsIcon
                icon={Add01Icon}
                size={13}
                strokeWidth={1.75}
                aria-hidden
              />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    aria-label={`Options for ${project.name}`}
                    className="flex size-5 cursor-pointer items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-black/[0.06] hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.08] dark:hover:text-neutral-100"
                  >
                    <HugeiconsIcon
                      icon={MoreHorizontalIcon}
                      size={14}
                      strokeWidth={1.7}
                      aria-hidden
                    />
                  </button>
                }
              />
              <DropdownMenuContent
                align="end"
                side="right"
                className="min-w-36 rounded-xl border border-black/[0.08] bg-white p-1 shadow-lg dark:border-white/[0.08] dark:bg-[#1a1a1a]"
              >
                <DropdownMenuItem
                  onClick={onNavigateSession}
                  render={<Link href={href} />}
                  className="cursor-pointer gap-2 rounded-lg text-xs text-neutral-700 focus:bg-black/[0.05] dark:text-neutral-300 dark:focus:bg-white/[0.07]"
                >
                  <HugeiconsIcon
                    icon={FolderOpenIcon}
                    size={14}
                    strokeWidth={1.65}
                    aria-hidden
                  />
                  <span>Open project</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="my-1 bg-black/[0.06] dark:bg-white/[0.07]" />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => setDeleteDialogOpen(true)}
                  className="cursor-pointer gap-2 rounded-lg text-xs text-rose-600 focus:bg-rose-500/[0.08] focus:text-rose-700 dark:text-rose-400 dark:focus:bg-rose-500/[0.14] dark:focus:text-rose-300"
                >
                  <HugeiconsIcon
                    icon={Delete02Icon}
                    size={14}
                    strokeWidth={1.65}
                    aria-hidden
                  />
                  <span>Delete</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      <ActionDialog
        open={deleteDialogOpen}
        onOpenChange={(nextOpen) => {
          if (!isDeleting) setDeleteDialogOpen(nextOpen);
        }}
        title="Delete project"
        description={
          <>
            Are you sure you want to delete{" "}
            <span className="font-semibold text-neutral-900 dark:text-neutral-100">
              {project.name}
            </span>
            ? This action cannot be undone and will permanently remove this
            project along with all its chats and uploaded documents.
          </>
        }
        icon={<HugeiconsIcon icon={Delete02Icon} size={18} aria-hidden />}
        iconVariant="destructive"
        confirmText="Delete project"
        confirmVariant="danger"
        loadingText="Deleting..."
        isLoading={isDeleting}
        onConfirm={handleDelete}
      />

      {!collapsed &&
        expanded &&
        (query ? (
          <SessionList
            sessions={sessions}
            project={project}
            activeSessionId={activeSessionId}
            onNavigateSession={onNavigateSession}
            onDeleteSession={onDeleteSession}
          />
        ) : (
          <ProjectChats
            key={project.knowledgeBaseId}
            project={project}
            activeSessionId={activeSessionId}
            onNavigateSession={onNavigateSession}
            onDeleteSession={onDeleteSession}
          />
        ))}
    </div>
  );
});

type SessionListProps = Pick<
  ProjectNodeProps,
  "project" | "activeSessionId" | "onNavigateSession" | "onDeleteSession"
>;

function SessionList({
  sessions,
  project,
  activeSessionId,
  onNavigateSession,
  onDeleteSession,
}: SessionListProps & { sessions: ChatSession[] }) {
  return (
    <div className="ms-3.5 mt-0.5 flex flex-col gap-0.5 border-s border-black/[0.06] ps-2 dark:border-white/[0.07]">
      {sessions.map((session) => (
        <SessionRow
          key={session.id}
          session={session}
          selected={session.id === activeSessionId}
          onNavigate={onNavigateSession}
          projectId={project.id}
          onDelete={onDeleteSession}
        />
      ))}
    </div>
  );
}

function ProjectChats(props: SessionListProps) {
  const { project, activeSessionId } = props;
  const chats = useProjectConversations(project.knowledgeBaseId);
  // The route gate owns the detail request. Subscribe without fetching it again.
  const { data: active } = useConversation(activeSessionId ?? undefined, false);
  const sessions = chats.conversations.map((chat) =>
    toSession(project.id, chat)
  );
  if (
    active &&
    active.knowledge_base_id === project.knowledgeBaseId &&
    !sessions.some((session) => session.id === active.id)
  ) {
    sessions.push(toSession(project.id, active));
  }

  if (chats.isLoading)
    return (
      <div
        role="status"
        aria-label={`Loading chats in ${project.name}`}
        className="ms-3.5 mt-0.5 flex flex-col gap-1 border-s border-black/[0.06] py-1 ps-2 dark:border-white/[0.07]"
      >
        <Skeleton className="h-5 w-4/5 rounded" />
        <Skeleton className="h-5 w-3/5 rounded" />
        <Skeleton className="h-5 w-2/3 rounded" />
      </div>
    );

  return (
    <>
      {sessions.length > 0 && <SessionList {...props} sessions={sessions} />}
      {chats.isError ? (
        <div
          role="alert"
          className="ms-3.5 flex items-center justify-between gap-2 ps-3 text-xs text-rose-600 dark:text-rose-400"
        >
          Couldn’t load chats
          <button
            type="button"
            onClick={() => void chats.retry()}
            className="cursor-pointer underline"
          >
            Retry
          </button>
        </div>
      ) : (
        !sessions.length &&
        !chats.hasMore && (
          <p className="ms-3.5 mt-0.5 border-s border-black/[0.06] py-1 ps-3 text-xs text-neutral-400 dark:border-white/[0.07] dark:text-neutral-500">
            No chats yet
          </p>
        )
      )}
      {(chats.hasMore || chats.canShowLess) && (
        <div className="ms-3.5 flex flex-wrap gap-3 border-s border-black/[0.06] ps-3 text-xs text-neutral-500 dark:border-white/[0.07] dark:text-neutral-400">
          {chats.hasMore && (
            <button
              type="button"
              className="h-6.5 cursor-pointer hover:text-neutral-900 dark:hover:text-neutral-100 disabled:cursor-wait"
              disabled={chats.isFetching}
              onClick={chats.loadMore}
            >
              {chats.isLoadingMore
                ? "Loading…"
                : chats.isLoadMoreError
                  ? "Retry loading more"
                  : "Show more"}
            </button>
          )}
          {chats.canShowLess && (
            <button
              type="button"
              className="h-6.5 cursor-pointer hover:text-neutral-900 dark:hover:text-neutral-100"
              disabled={chats.isFetching}
              onClick={chats.showLess}
            >
              Show less
            </button>
          )}
        </div>
      )}
    </>
  );
}
