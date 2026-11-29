"use client";

import { Suspense, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RiAddLine, RiFolder6Line } from "@remixicon/react";
import { BoardButton } from "@repo/ui";
import {
  AiChatComposer,
  DEFAULT_EFFORT,
  type ComposerSubmitData,
} from "@/components/ai-chat";
import {
  ChatWelcome,
  KnowledgeBaseHeaderButton,
  StarterPrompts,
} from "@/app/(dashboard)/_components/chat-welcome";
import { DashboardHeader } from "@/app/(dashboard)/_components/dashboard-header";
import { NewProjectDialog } from "@/app/(dashboard)/_components/new-project/new-project-dialog";
import { useDashboardProjects } from "@/app/(dashboard)/_components/sidebar/sidebar-data-provider";
import { useComposerModel } from "@/app/(dashboard)/_hooks/use-composer-model";

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoadingShell />}>
      <DashboardPageContent />
    </Suspense>
  );
}

function DashboardLoadingShell() {
  return (
    <>
      <DashboardHeader
        items={[
          {
            label: "Workspace",
            icon: <RiFolder6Line className="size-4 text-zinc-400" />,
          },
          { label: "Get started", current: true },
        ]}
      />
      <ChatWelcome
        emptyHeading="Loading workspace"
        emptyDescription="Fetching your projects…"
      >
        <div
          className="h-12 w-full animate-pulse rounded-[28px] border border-zinc-200/80 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/60"
          role="status"
          aria-label="Loading projects"
        />
      </ChatWelcome>
    </>
  );
}

function DashboardPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    projects,
    projectsLoading,
    projectsError,
    retryProjects,
    createChat,
  } = useDashboardProjects();
  const { model, setModel, modelOptions, isLoadingModels } = useComposerModel();
  const [draft, setDraft] = useState("");
  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const [isCreatingChat, startChatTransition] = useTransition();
  const creatingChat = useRef(false);

  const selectedProjectId = searchParams.get("project") ?? "";
  const project =
    projects.find(({ id }) => id === selectedProjectId) ?? projects[0];

  function handleProjectChange(nextProjectId: string) {
    if (!nextProjectId || nextProjectId === project?.id) return;
    router.replace(`/dashboard?project=${encodeURIComponent(nextProjectId)}`, {
      scroll: false,
    });
  }

  function sendFirstMessage(data: ComposerSubmitData) {
    if (!project || creatingChat.current || isCreatingChat) return;

    creatingChat.current = true;
    startChatTransition(async () => {
      try {
        if (await createChat(project.id, data)) setDraft("");
      } finally {
        creatingChat.current = false;
      }
    });
  }

  function handleStarterSelect(prompt: string) {
    if (!project || isCreatingChat) return;
    sendFirstMessage({
      text: prompt,
      model,
      effort: DEFAULT_EFFORT,
      mode: "agent",
      attachments: [],
    });
  }

  let content;
  if (project) {
    content = (
      <ChatWelcome project={project}>
        <AiChatComposer
          value={draft}
          onChange={setDraft}
          model={model}
          onModelChange={setModel}
          models={modelOptions}
          modelSelectorDisabled={isLoadingModels}
          effort={DEFAULT_EFFORT}
          effortSelectorDisabled
          mode="agent"
          modeSelectorDisabled
          project={project}
          projects={projects}
          onProjectChange={handleProjectChange}
          projectSelectorDisabled={isCreatingChat}
          placeholder="Ask me anything"
          disabled={isCreatingChat}
          onSubmit={sendFirstMessage}
          onCancel={() => undefined}
        />
        <StarterPrompts
          disabled={isCreatingChat}
          onSelect={handleStarterSelect}
        />
        {isCreatingChat && (
          <p
            className="mt-2 px-2 text-xs text-zinc-600 dark:text-zinc-400"
            role="status"
          >
            Opening your chat…
          </p>
        )}
      </ChatWelcome>
    );
  } else if (projectsLoading) {
    return <DashboardLoadingShell />;
  } else if (projectsError) {
    content = (
      <ChatWelcome
        emptyHeading="Couldn’t load projects"
        emptyDescription={projectsError.message}
      >
        <div className="flex justify-center">
          <BoardButton variant="secondary" size="small" onClick={retryProjects}>
            Retry
          </BoardButton>
        </div>
      </ChatWelcome>
    );
  } else {
    content = (
      <ChatWelcome
        emptyHeading="Create a project to get started"
        emptyDescription="Create your first project and upload PDFs to start asking questions."
      >
        <div className="flex justify-center">
          <BoardButton
            variant="primary"
            size="medium"
            leadingIcon={RiAddLine}
            onClick={() => setProjectDialogOpen(true)}
          >
            Create project
          </BoardButton>
        </div>
      </ChatWelcome>
    );
  }

  return (
    <>
      <DashboardHeader
        items={[
          {
            label: project ? project.name : "Workspace",
            icon: <RiFolder6Line className="size-4 text-zinc-400" />,
          },
          {
            label: project ? "New chat" : "Get started",
            current: true,
          },
        ]}
        actions={<KnowledgeBaseHeaderButton project={project} />}
      />
      {content}
      {projectDialogOpen && (
        <NewProjectDialog open onOpenChange={setProjectDialogOpen} />
      )}
    </>
  );
}
