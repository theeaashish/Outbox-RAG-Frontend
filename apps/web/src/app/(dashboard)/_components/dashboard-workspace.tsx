"use client";

import { useState } from "react";
import {
  RiAddLine,
  RiDeleteBinLine,
  RiFolder6Line,
  RiMoreFill,
} from "@remixicon/react";
import {
  ActionDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ui";
import { KnowledgeBaseHeaderButton } from "@/app/(dashboard)/_components/chat-welcome";
import { DashboardHeader } from "@/app/(dashboard)/_components/dashboard-header";
import { ConversationChat } from "@/app/(dashboard)/_components/conversation-chat";
import { useDashboardProjects } from "@/app/(dashboard)/_components/sidebar/sidebar-data-provider";

interface ProjectSummary {
  id: string;
  name: string;
  knowledgeBaseId?: string;
}

interface DashboardWorkspaceProps {
  conversationId: string;
  project?: ProjectSummary;
  sessionTitle?: string;
}

export function DashboardWorkspace({
  conversationId,
  project,
  sessionTitle,
}: DashboardWorkspaceProps) {
  const { openNewChat, deleteChat } = useDashboardProjects();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const projectName = project?.name ?? "Workspace";
  const sessionName = sessionTitle ?? "New chat";

  async function handleDeleteChat() {
    if (!project || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteChat(project.id, conversationId);
      setDeleteDialogOpen(false);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <DashboardHeader
        items={[
          {
            label: projectName,
            icon: <RiFolder6Line className="size-4 text-zinc-400" />,
          },
          { label: sessionName, current: true },
        ]}
        actions={
          <>
            <KnowledgeBaseHeaderButton project={project} />
            {project ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <button
                      type="button"
                      aria-label="More options"
                      title="More options"
                      className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                    />
                  }
                >
                  <RiMoreFill className="size-4" aria-hidden />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-40">
                  <DropdownMenuItem
                    onClick={() => openNewChat(project.id)}
                    className="cursor-pointer gap-2 text-xs text-zinc-700 focus:bg-zinc-100 dark:text-zinc-300 dark:focus:bg-zinc-800"
                  >
                    <RiAddLine className="size-3.5" aria-hidden />
                    <span>New chat</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => setDeleteDialogOpen(true)}
                    className="cursor-pointer gap-2 text-xs text-red-600 focus:bg-red-50 focus:text-red-700 dark:focus:bg-red-950/50 dark:focus:text-red-400"
                  >
                    <RiDeleteBinLine className="size-3.5" aria-hidden />
                    <span>Delete chat</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </>
        }
      />

      <ConversationChat
        key={conversationId}
        conversationId={conversationId}
        project={project}
      />

      <ActionDialog
        open={deleteDialogOpen}
        onOpenChange={(nextOpen) => {
          if (!isDeleting) setDeleteDialogOpen(nextOpen);
        }}
        title="Delete chat"
        description={
          <>
            Are you sure you want to delete{" "}
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {sessionName}
            </span>
            ? This will permanently remove all messages in this conversation.
          </>
        }
        icon={RiDeleteBinLine}
        iconVariant="destructive"
        confirmText="Delete chat"
        confirmVariant="danger"
        loadingText="Deleting..."
        isLoading={isDeleting}
        onConfirm={handleDeleteChat}
      />
    </div>
  );
}
