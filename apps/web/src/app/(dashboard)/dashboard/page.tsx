"use client";

import { Suspense, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, Folder01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@repo/ui";
import { AiChatComposer, type ComposerSubmitData } from "@/components/ai-chat";
import {
  ChatWelcome,
  type ChatWelcomeProject,
} from "@/app/(dashboard)/_components/chat-welcome";
import { DashboardHeader } from "@/app/(dashboard)/_components/dashboard-header";
import { ChatFrame } from "@/app/(dashboard)/_components/chat-frame";
import {
  newChatPath,
  newProjectPath,
  projectsPath,
} from "@/app/(dashboard)/_lib/project-path";
import {
  useDashboardProjects,
  useProjectActions,
} from "@/app/(dashboard)/_components/sidebar/sidebar-data-provider";
import { useComposerEffort } from "../_hooks/use-composer-effort";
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
            icon: (
              <HugeiconsIcon
                icon={Folder01Icon}
                size={14}
                strokeWidth={1.65}
                className="text-neutral-400"
                aria-hidden
              />
            ),
          },
          { label: "Get started", current: true },
        ]}
      />
      <ChatWelcome
        emptyHeading="Loading workspace"
        emptyDescription="Fetching your projects…"
      >
        <div
          className="h-11 w-full animate-pulse rounded-[24px] bg-black/[0.04] dark:bg-white/[0.06]"
          role="status"
          aria-label="Loading projects"
        />
      </ChatWelcome>
    </>
  );
}

function DashboardPageContent() {
  const router = useRouter();

  const {
    projects,
    activeProjectId,
    projectsLoading,
    projectsError,
    retryProjects,
  } = useDashboardProjects();
  const project = projects.find(({ id }) => id === activeProjectId);
  let content;
  if (project) {
    content = <NewChatComposer project={project} projects={projects} />;
  } else if (projectsLoading) {
    return <DashboardLoadingShell />;
  } else if (projectsError) {
    content = (
      <ChatWelcome
        emptyHeading="Couldn’t load projects"
        emptyDescription={projectsError.message}
      >
        <div className="flex justify-center">
          <Button variant="outline" onClick={retryProjects}>
            Retry
          </Button>
        </div>
      </ChatWelcome>
    );
  } else if (activeProjectId !== null) {
    content = (
      <ChatWelcome
        emptyHeading="Project unavailable"
        emptyDescription="This project may have been deleted or you may no longer have access."
      >
        <div className="flex justify-center">
          <Button variant="outline" onClick={() => router.push(projectsPath)}>
            Back to projects
          </Button>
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
          <Button
            size="lg"
            onClick={() => router.push(newProjectPath)}
            className="h-[30px] gap-1.5 rounded-lg px-3 text-[13px]"
          >
            <HugeiconsIcon
              icon={Add01Icon}
              size={15}
              strokeWidth={1.85}
              aria-hidden
            />
            <span>Create project</span>
          </Button>
        </div>
      </ChatWelcome>
    );
  }

  return (
    <ChatFrame project={project} title={project ? "New chat" : "Get started"}>
      {content}
    </ChatFrame>
  );
}

function NewChatComposer({
  project,
  projects,
}: {
  project: ChatWelcomeProject;
  projects: ChatWelcomeProject[];
}) {
  const router = useRouter();
  const { createChat } = useProjectActions();
  const { model, setModel, modelOptions, isLoadingModels } = useComposerModel();
  const {
    effort,
    setEffort,
    balancedEnabled,
    effortNotice,
    clearEffortNotice,
    checkEffort,
  } = useComposerEffort();
  const [draft, setDraft] = useState("");

  const [isCreatingChat, startChatTransition] = useTransition();
  const creatingChat = useRef(false);

  function handleProjectChange(nextProjectId: string) {
    if (!nextProjectId || nextProjectId === project.id) return;
    router.replace(newChatPath(nextProjectId), {
      scroll: false,
    });
  }

  function sendFirstMessage(data: ComposerSubmitData) {
    if (creatingChat.current || isCreatingChat) return;

    if (!checkEffort(data.effort)) return;
    creatingChat.current = true;
    startChatTransition(async () => {
      const created = await createChat(project.id, data).finally(() => {
        creatingChat.current = false;
      });
      if (created) setDraft("");
    });
  }

  return (
    <ChatWelcome
      project={project}
      hidePrompts={isCreatingChat || !!draft}
      onPrompt={setDraft}
    >
      <AiChatComposer
        value={draft}
        onChange={setDraft}
        model={model}
        onModelChange={setModel}
        models={modelOptions}
        modelSelectorDisabled={isLoadingModels}
        effort={effort}
        balancedEnabled={balancedEnabled}
        onEffortChange={setEffort}
        effortNotice={effortNotice}
        onDismissEffortNotice={clearEffortNotice}
        effortSelectorDisabled={!balancedEnabled}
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
}
