import { apiClient } from "@/lib/api";
import type {
  CreateProjectInput,
  Project,
  ProjectListResponse,
  UpdateProjectInput,
} from "./types";

const PROJECTS_PATH = "/api/v1/projects";

export function listProjects(
  options: { signal?: AbortSignal; limit?: number; offset?: number } = {}
): Promise<ProjectListResponse> {
  return apiClient.get<ProjectListResponse>(PROJECTS_PATH, {
    signal: options.signal,
    params: { limit: options.limit, offset: options.offset },
  });
}

const PROJECT_BATCH_SIZE = 100;

export async function listAllProjects({ signal }: { signal: AbortSignal }) {
  const projects = new Map<string, Project>();
  let offset = 0;
  // The API returns no total or next-page token. A short batch marks the end.
  while (true) {
    const { results } = await listProjects({
      limit: PROJECT_BATCH_SIZE,
      offset,
      signal,
    });
    const previousSize = projects.size;
    for (const project of results) projects.set(project.id, project);
    if (results.length < PROJECT_BATCH_SIZE)
      return Array.from(projects.values());
    if (projects.size === previousSize) {
      throw new Error("Project pagination did not advance");
    }
    offset += results.length;
  }
}

export function createProject(
  input: CreateProjectInput,
  options: { signal?: AbortSignal } = {}
): Promise<Project> {
  return apiClient.post<Project>(PROJECTS_PATH, input, {
    signal: options.signal,
  });
}

export function getProject(
  projectId: string,
  options: { signal?: AbortSignal } = {}
): Promise<Project> {
  return apiClient.get<Project>(`${PROJECTS_PATH}/${projectId}`, {
    signal: options.signal,
  });
}

export function updateProject(
  projectId: string,
  input: UpdateProjectInput,
  options: { signal?: AbortSignal } = {}
): Promise<Project> {
  return apiClient.patch<Project>(`${PROJECTS_PATH}/${projectId}`, input, {
    signal: options.signal,
  });
}

export function deleteProject(
  projectId: string,
  options: { signal?: AbortSignal } = {}
): Promise<void> {
  return apiClient.delete<void>(`${PROJECTS_PATH}/${projectId}`, {
    signal: options.signal,
  });
}
