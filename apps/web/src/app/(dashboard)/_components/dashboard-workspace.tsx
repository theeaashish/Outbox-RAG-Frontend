"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Delete02Icon,
  MoreHorizontalIcon,
} from "@hugeicons/core-free-icons";

import {
  ActionDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ui";
import { ChatFrame } from "./chat-frame";
import {
  ConversationChat,
  type ConversationChatProps,
} from "@/app/(dashboard)/_components/conversation-chat";
import { useProjectActions } from "@/app/(dashboard)/_components/sidebar/sidebar-data-provider";

interface ProjectSummary {
  id: string;
  name: string;
  knowledgeBaseId?: string;
}

interface DashboardWorkspaceProps extends Pick<
  ConversationChatProps,
  "chatHistory"
> {
  conversationId: string;
  project?: ProjectSummary;
  sessionTitle?: string;
}

export function DashboardWorkspace({
  conversationId,
  project,
  sessionTitle,
  chatHistory,
}: DashboardWorkspaceProps) {
  const { openNewChat, deleteChat } = useProjectActions();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const sessionName = sessionTitle ?? "New chat";

  async function handleDeleteChat() {
    if (!project || isDeleting) return;
    setIsDeleting(true);
    await deleteChat(project.id, conversationId).finally(() =>
      setIsDeleting(false)
    );
    setDeleteDialogOpen(false);
  }

  return (
    <ChatFrame
      project={project}
      title={sessionName}
      actions={
        <>
          {project ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    aria-label="More options"
                    title="More options"
                    className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-black/[0.05] hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.07] dark:hover:text-neutral-100"
                  />
                }
              >
                <HugeiconsIcon
                  icon={MoreHorizontalIcon}
                  size={16}
                  strokeWidth={1.7}
                  aria-hidden
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="min-w-40 rounded-xl border border-black/[0.08] bg-white p-1 shadow-lg dark:border-white/[0.08] dark:bg-[#1a1a1a]"
              >
                <DropdownMenuItem
                  onClick={() => openNewChat(project.id)}
                  className="cursor-pointer gap-2 rounded-lg text-xs text-neutral-700 focus:bg-black/[0.05] dark:text-neutral-300 dark:focus:bg-white/[0.07]"
                >
                  <HugeiconsIcon
                    icon={Add01Icon}
                    size={14}
                    strokeWidth={1.7}
                    aria-hidden
                  />
                  <span>New chat</span>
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
                  <span>Delete chat</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </>
      }
    >
      <ConversationChat
        key={conversationId}
        chatHistory={chatHistory}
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
        icon={<HugeiconsIcon icon={Delete02Icon} size={18} aria-hidden />}
        iconVariant="destructive"
        confirmText="Delete chat"
        confirmVariant="danger"
        loadingText="Deleting..."
        isLoading={isDeleting}
        onConfirm={handleDeleteChat}
      />
    </ChatFrame>
  );
}
