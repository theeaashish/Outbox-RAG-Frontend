"use client";

import { useState } from "react";
import Link from "next/link";
import {
  RiAddLine,
  RiArrowRightUpLine,
  RiDeleteBinLine,
  RiFolder6Line,
  RiFolderOpenLine,
  RiMoreFill,
} from "@remixicon/react";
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
import { usePathname } from "next/navigation";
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
  onDelete: (sessionId: string) => void;
}

function SessionRow({
  session,
  selected,
  onNavigate,
  onDelete,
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
          "flex h-7 w-full cursor-pointer items-center justify-between rounded-lg px-2 text-start text-xs outline-none transition-colors focus-visible:ring-1 focus-visible:ring-ring/35",
          selected
            ? "bg-linear-to-b from-accent-500 to-accent-600 font-medium text-white shadow-nav-selected"
            : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800/40 dark:hover:text-zinc-200"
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
            "min-w-5 shrink-0 text-end text-[10px] tabular-nums max-md:opacity-0 transition-opacity duration-150 group-focus-within/chat:opacity-0 group-hover/chat:opacity-0",
            selected ? "font-medium text-white/80" : "text-zinc-400"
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
                  "flex size-5 cursor-pointer items-center justify-center rounded transition-colors",
                  selected
                    ? "text-white/80 hover:bg-white/20 hover:text-white"
                    : "text-zinc-400 hover:bg-zinc-200/80 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
                )}
              >
                <RiMoreFill className="size-3.5" aria-hidden />
              </button>
            }
          />
          <DropdownMenuContent align="end" side="right" className="min-w-32">
            <DropdownMenuItem
              variant="destructive"
              onClick={() => onDelete(session.id)}
              className="cursor-pointer gap-2 text-xs text-red-600 focus:bg-red-50 focus:text-red-700 dark:focus:bg-red-950/50 dark:focus:text-red-400"
            >
              <RiDeleteBinLine className="size-3.5" aria-hidden />
              <span>Delete chat</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

interface ProjectNodeProps {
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

export function ProjectNode({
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
  const selected = usePathname() === href;
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const sessions = project.sessions ?? [];
  const expanded = query ? sessions.length > 0 : Boolean(project.expanded);

  const FolderIcon = expanded ? RiFolderOpenLine : RiFolder6Line;

  const handleDelete = async () => {
    if (!onDeleteProject) return;
    try {
      setIsDeleting(true);
      await onDeleteProject(project.id);
      setDeleteDialogOpen(false);
    } catch {
      // Handled in provider toast
    } finally {
      setIsDeleting(false);
    }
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
              "flex size-9 items-center justify-center rounded-lg text-zinc-500 outline-none transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-1 focus-visible:ring-ring/35 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100",
              selected &&
                "bg-zinc-200/60 text-zinc-950 dark:bg-zinc-800 dark:text-zinc-50"
            )}
          >
            <FolderIcon className="size-4 shrink-0" aria-hidden />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => onToggle(project.id)}
            aria-expanded={expanded}
            title={project.name}
            className={cx(
              "flex h-8 w-full cursor-pointer items-center gap-2 rounded-lg ps-2 pe-2 text-start text-xs font-medium outline-none transition-colors focus-visible:ring-1 focus-visible:ring-ring/35 group-focus-within/project:pe-17 group-hover/project:pe-17 max-md:pe-17",
              selected
                ? "bg-zinc-200/60 text-zinc-950 dark:bg-zinc-800/80 dark:text-zinc-50"
                : "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100"
            )}
          >
            <FolderIcon
              className={cx(
                "size-4 shrink-0",
                selected || expanded
                  ? "text-zinc-700 dark:text-zinc-200"
                  : "text-zinc-500 dark:text-zinc-400"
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
              className="flex size-5 items-center justify-center rounded text-zinc-400 transition-colors hover:bg-zinc-200/80 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
            >
              <RiArrowRightUpLine className="size-3.5" aria-hidden />
            </Link>
            <button
              type="button"
              aria-label={`New chat in ${project.name}`}
              title="New chat"
              onClick={() => onNewChat(project.id)}
              className="flex size-5 cursor-pointer items-center justify-center rounded text-zinc-400 transition-colors hover:bg-zinc-200/80 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
            >
              <RiAddLine className="size-3.5" aria-hidden />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    aria-label={`Options for ${project.name}`}
                    className="flex size-5 cursor-pointer items-center justify-center rounded text-zinc-400 transition-colors hover:bg-zinc-200/80 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
                  >
                    <RiMoreFill className="size-3.5" aria-hidden />
                  </button>
                }
              />
              <DropdownMenuContent
                align="end"
                side="right"
                className="min-w-36"
              >
                <DropdownMenuItem
                  onClick={onNavigateSession}
                  render={<Link href={href} />}
                  className="cursor-pointer gap-2 text-xs text-zinc-700 focus:bg-zinc-100 dark:text-zinc-300 dark:focus:bg-zinc-800"
                >
                  <RiFolderOpenLine className="size-3.5" aria-hidden />
                  <span>Open project</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => setDeleteDialogOpen(true)}
                  className="cursor-pointer gap-2 text-xs text-red-600 focus:bg-red-50 focus:text-red-700 dark:focus:bg-red-950/50 dark:focus:text-red-400"
                >
                  <RiDeleteBinLine className="size-3.5" aria-hidden />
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
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {project.name}
            </span>
            ? This action cannot be undone and will permanently remove this
            project along with all its chats and uploaded documents.
          </>
        }
        icon={RiDeleteBinLine}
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
}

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
    <div className="ms-4 mt-0.5 flex flex-col gap-0.5 border-l border-zinc-200 ps-2 dark:border-zinc-800">
      {sessions.map((session) => (
        <SessionRow
          key={session.id}
          session={session}
          selected={session.id === activeSessionId}
          onNavigate={onNavigateSession}
          onDelete={(sessionId) => onDeleteSession(project.id, sessionId)}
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
        className="ms-4 mt-0.5 flex flex-col gap-1 border-l border-zinc-200 py-1 ps-2 dark:border-zinc-800"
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
          className="ms-4 flex items-center justify-between gap-2 ps-3 text-xs text-rose-600"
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
          <p className="ms-4 mt-0.5 border-l border-zinc-200 py-1 ps-3 text-xs text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
            No chats yet
          </p>
        )
      )}
      {(chats.hasMore || chats.canShowLess) && (
        <div className="ms-4 flex flex-wrap gap-3 border-l border-zinc-200 ps-4 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
          {chats.hasMore && (
            <button
              type="button"
              className="h-7 cursor-pointer hover:underline disabled:cursor-wait"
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
              className="h-7 cursor-pointer hover:underline"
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
