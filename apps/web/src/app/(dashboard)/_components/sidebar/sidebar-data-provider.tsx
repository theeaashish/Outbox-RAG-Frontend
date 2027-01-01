"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { toast } from "sonner";

import type { ProjectItem } from "./sidebar-data";
import { useDeleteProject, useProjects } from "@/features/projects";
import {
  useCreateProjectConversation,
  useDeleteConversation,
} from "@/features/conversations";
import {
  dashboardConversationPath,
  parseDashboardConversationPath,
} from "@/app/(dashboard)/_lib/conversation-path";
import {
  activeProjectIdForRoute,
  newChatPath,
  projectsPath,
} from "@/app/(dashboard)/_lib/project-path";
import type { ComposerSubmitData } from "@/components/ai-chat";

interface DashboardProjectsContextValue {
  projects: ProjectItem[];
  projectsLoading: boolean;
  projectsError: Error | null;
  retryProjects: () => void;
  activeSessionId: string | null;
  activeProjectId: string | null;
}
interface ProjectActions {
  openNewChat: (projectId: string) => void;
  createChat: (
    projectId: string,
    firstMessage?: ComposerSubmitData
  ) => Promise<boolean>;
  peekFirstMessage: (conversationId: string) => ComposerSubmitData | undefined;
  takeFirstMessage: (conversationId: string) => ComposerSubmitData | undefined;
  deleteChat: (projectId: string, sessionId: string) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
}

const ProjectActionsContext = createContext<ProjectActions | null>(null);
const ExpansionContext = createContext<{
  expandedProjectIds: ReadonlySet<string>;
  toggleProject: (projectId: string) => void;
} | null>(null);

export function useProjectActions() {
  const actions = useContext(ProjectActionsContext);
  if (!actions)
    throw new Error("Project actions require DashboardProjectsProvider");
  return actions;
}

export function useProjectExpansion() {
  const expansion = useContext(ExpansionContext);
  if (!expansion)
    throw new Error("Project expansion requires DashboardProjectsProvider");
  return expansion;
}

const DashboardProjectsContext =
  createContext<DashboardProjectsContextValue | null>(null);

interface DashboardProjectsProviderProps {
  children: ReactNode;
}

export function DashboardProjectsProvider({
  children,
}: DashboardProjectsProviderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const routeIds = useMemo(
    () => parseDashboardConversationPath(pathname),
    [pathname]
  );
  const activeSessionId = routeIds?.conversationId ?? null;
  const params = useParams<{ projectId?: string }>();
  const searchParams = useSearchParams();

  const {
    data: rawProjects,
    isLoading: projectsLoading,
    error: projectsQueryError,
    refetch: refetchProjects,
  } = useProjects();
  const projectsList = useMemo(() => rawProjects ?? [], [rawProjects]);

  const activeProjectId = activeProjectIdForRoute({
    pathname,
    projectId: params.projectId,
    requestedProjectId: searchParams.get("project"),
    defaultProjectId: projectsList[0]?.id,
  });

  const [expandedProjectIds, setExpandedProjectIds] = useState(
    () => new Set(activeProjectId ? [activeProjectId] : [])
  );
  const expand = useCallback((id: string) => {
    setExpandedProjectIds((prev) =>
      prev.has(id) ? prev : new Set(prev).add(id)
    );
  }, []);
  // A route change opens its folder once. Users may still collapse it.
  const [previousProject, setPreviousProject] = useState(activeProjectId);
  if (previousProject !== activeProjectId) {
    setPreviousProject(activeProjectId);
    if (activeProjectId) expand(activeProjectId);
  }

  const { mutateAsync: createConversationMutation } =
    useCreateProjectConversation();
  const firstMessages = useRef(new Map<string, ComposerSubmitData>());
  const { mutateAsync: deleteConversationMutation } = useDeleteConversation();
  const { mutateAsync: deleteProjectMutation } = useDeleteProject();

  const toggleProject = useCallback((projectId: string) => {
    setExpandedProjectIds((prev) => {
      const next = new Set(prev);
      if (next.has(projectId)) {
        next.delete(projectId);
      } else {
        next.add(projectId);
      }
      return next;
    });
  }, []);

  const projects = useMemo<ProjectItem[]>(() => {
    return projectsList.map((project) => {
      return {
        id: project.id,
        name: project.name,
        ...(project.description ? { description: project.description } : {}),
        knowledgeBaseId: project.knowledge_base_id,
      };
    });
  }, [projectsList]);

  const openNewChat = useCallback(
    (projectId: string) => {
      expand(projectId);
      router.push(newChatPath(projectId));
    },
    [expand, router]
  );

  const createChat = useCallback(
    async (projectId: string, firstMessage?: ComposerSubmitData) => {
      try {
        const conversation = await createConversationMutation(projectId);
        if (firstMessage)
          firstMessages.current.set(conversation.id, firstMessage);
        expand(projectId);
        router.push(dashboardConversationPath(projectId, conversation.id));
        return true;
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Unable to create chat"
        );
        return false;
      }
    },
    [createConversationMutation, expand, router]
  );

  const peekFirstMessage = useCallback(
    (conversationId: string) => firstMessages.current.get(conversationId),
    []
  );

  const takeFirstMessage = useCallback((conversationId: string) => {
    const firstMessage = firstMessages.current.get(conversationId);
    firstMessages.current.delete(conversationId);
    return firstMessage;
  }, []);

  const deleteChat = useCallback(
    async (projectId: string, sessionId: string) => {
      const project = projectsList.find((p) => p.id === projectId);
      const knowledgeBaseId = project?.knowledge_base_id;
      if (!knowledgeBaseId) return;

      try {
        await deleteConversationMutation({
          conversationId: sessionId,
          knowledgeBaseId,
        });
        if (activeSessionId === sessionId) {
          router.replace(newChatPath(projectId));
        }
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Unable to delete chat"
        );
      }
    },
    [projectsList, deleteConversationMutation, activeSessionId, router]
  );

  const deleteProject = useCallback(
    async (projectId: string) => {
      try {
        await deleteProjectMutation({ projectId });
        toast.success("Project deleted successfully");
        if (activeProjectId === projectId) {
          router.replace(projectsPath);
        }
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Unable to delete project"
        );
        throw error;
      }
    },
    [deleteProjectMutation, activeProjectId, router]
  );

  const value = useMemo<DashboardProjectsContextValue>(
    () => ({
      projects,
      projectsLoading,
      projectsError:
        projectsQueryError instanceof Error ? projectsQueryError : null,
      retryProjects: () => {
        void refetchProjects();
      },
      activeSessionId,
      activeProjectId,
    }),
    [
      projects,
      projectsLoading,
      projectsQueryError,
      refetchProjects,
      activeSessionId,
      activeProjectId,
    ]
  );
  const actions = useMemo(
    () => ({
      openNewChat,
      createChat,
      peekFirstMessage,
      takeFirstMessage,
      deleteChat,
      deleteProject,
    }),
    [
      openNewChat,
      createChat,
      peekFirstMessage,
      takeFirstMessage,
      deleteChat,
      deleteProject,
    ]
  );
  const expansion = useMemo(
    () => ({ expandedProjectIds, toggleProject }),
    [expandedProjectIds, toggleProject]
  );

  return (
    <DashboardProjectsContext value={value}>
      <ProjectActionsContext value={actions}>
        <ExpansionContext value={expansion}>{children}</ExpansionContext>
      </ProjectActionsContext>
    </DashboardProjectsContext>
  );
}

// Required dependency: the sidebar without its provider is a bug, so we throw.
export function useDashboardProjects() {
  const context = useContext(DashboardProjectsContext);
  if (!context) {
    throw new Error(
      "useDashboardProjects must be used within <DashboardProjectsProvider>"
    );
  }
  return context;
}
