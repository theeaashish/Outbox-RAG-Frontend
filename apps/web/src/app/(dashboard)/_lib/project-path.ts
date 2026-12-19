export const projectsPath = "/dashboard/projects";
export const newProjectPath = projectsPath + "/new";

export function projectPath(id: string) {
  return projectsPath + "/" + encodeURIComponent(id);
}

export function newChatPath(id: string) {
  return "/dashboard?project=" + encodeURIComponent(id);
}

export function activeProjectIdForRoute({
  pathname,
  projectId,
  requestedProjectId,
  defaultProjectId,
}: {
  pathname: string;
  projectId: string | undefined;
  requestedProjectId: string | null;
  defaultProjectId: string | undefined;
}) {
  if (projectId) return projectId;
  if (pathname !== "/dashboard") return null;
  // Keep explicit IDs even when unavailable so a draft can't go to another project.
  return requestedProjectId ?? defaultProjectId ?? null;
}
