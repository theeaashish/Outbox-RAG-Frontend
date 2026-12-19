"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { RiAddLine, RiArrowRightSLine } from "@remixicon/react";
import { Button, cx } from "@repo/ui";
import { documentListOptions } from "@/features/documents";
import { useProjects } from "@/features/projects";
import { DashboardHeader } from "@/app/(dashboard)/_components/dashboard-header";
import {
  DocumentListSkeleton,
  Folder,
  LibraryPage,
  LibraryTools,
  ProjectCardsSkeleton,
  Retry,
  SectionTitle,
  muted,
  type Sort,
} from "@/app/(dashboard)/_components/projects/library-tools";
import { DocumentList } from "@/app/(dashboard)/_components/projects/documents";
import {
  newProjectPath,
  projectPath,
} from "@/app/(dashboard)/_lib/project-path";

const PAGE_SIZE = 8;
const RECENT_LIMIT = 6;

export default function ProjectsPage() {
  const { data: projects = [], isLoading, isError, refetch } = useProjects();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("recent");
  const [grid, setGrid] = useState(true);
  const [page, setPage] = useState(0);
  const trimmedQuery = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      projects
        .filter((p) =>
          [p.name, p.description].some((value) =>
            value?.toLowerCase().includes(trimmedQuery)
          )
        )
        .sort((a, b) =>
          sort === "name"
            ? a.name.localeCompare(b.name)
            : Date.parse(b.created_at) - Date.parse(a.created_at)
        ),
    [projects, trimmedQuery, sort]
  );
  const lastPage = Math.max(0, Math.ceil(filtered.length / PAGE_SIZE) - 1);
  const current = Math.min(page, lastPage);
  const visible = useMemo(
    () => filtered.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE),
    [filtered, current]
  );

  // The API lists PDFs per knowledge base. Bound requests to the visible folders.
  const queries = useQueries({
    queries: visible.map((project) =>
      documentListOptions(project.knowledge_base_id)
    ),
  });
  const recent = useMemo(
    () =>
      queries
        .flatMap(
          (q, index) =>
            q.data?.results.map((document) => ({
              document,
              project: visible[index],
            })) ?? []
        )
        .sort(
          (a, b) =>
            Date.parse(b.document.created_at) -
            Date.parse(a.document.created_at)
        )
        .slice(0, RECENT_LIMIT),
    [queries, visible]
  );
  const loadingFiles = queries.some((q) => q.isLoading);
  const failed = queries.filter((q) => q.isError);
  return (
    <>
      <DashboardHeader
        items={[{ label: "Projects", current: true }]}
        className="md:hidden"
      />
      <LibraryPage>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-4 @lg:mt-5">
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <Button
            nativeButton={false}
            render={<Link href={newProjectPath} />}
            className="px-2.5"
          >
            <RiAddLine data-icon="inline-start" aria-hidden />
            Create project
          </Button>
        </div>
        <p className={cx("mt-2 text-[13px]", muted)}>
          Open a project to manage its PDFs and pick up a conversation.
        </p>
        {isLoading ? (
          <div className="mt-9 space-y-10">
            <ProjectCardsSkeleton count={4} grid={grid} />
            <DocumentListSkeleton count={4} grid={grid} />
          </div>
        ) : isError ? (
          <div className="mt-6">
            <Retry onClick={() => void refetch()}>
              Couldn’t load projects. Please check your connection and try
              again.
            </Retry>
          </div>
        ) : projects.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-24 text-center">
            <Folder className="w-12" />
            <h2 className="text-base font-medium">
              Your first project starts here
            </h2>
            <p className={cx("max-w-sm text-xs", muted)}>
              Create a project and add the PDFs you want to ask about.
            </p>
            <Button
              nativeButton={false}
              render={<Link href={newProjectPath} />}
              className="mt-1 px-2.5"
            >
              <RiAddLine data-icon="inline-start" aria-hidden />
              Create project
            </Button>
          </div>
        ) : (
          <>
            <div className="mt-9 mb-4 flex flex-wrap items-center justify-between gap-3">
              <SectionTitle count={filtered.length}>All projects</SectionTitle>
              <LibraryTools
                label="Search projects"
                query={query}
                onQuery={(q) => {
                  setQuery(q);
                  setPage(0);
                }}
                grid={grid}
                onGrid={setGrid}
                sort={sort}
                onSort={(s) => {
                  setSort(s);
                  setPage(0);
                }}
              />
            </div>
            {visible.length === 0 ? (
              <p className={cx("py-6 text-xs", muted)}>
                No matching projects.{" "}
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0 align-baseline text-xs"
                  onClick={() => setQuery("")}
                >
                  Clear search
                </Button>
              </p>
            ) : (
              <>
                <ul
                  className={
                    grid
                      ? "grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-3 @6xl:grid-cols-4"
                      : "divide-y divide-zinc-100 dark:divide-zinc-800"
                  }
                >
                  {visible.map((project, i) => {
                    const count = queries[i]?.data?.results.length;
                    return (
                      <li key={project.id} className="min-w-0">
                        <Link
                          href={projectPath(project.id)}
                          className={cx(
                            "group flex min-h-18 items-center gap-3 rounded-xl p-3 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800",
                            grid &&
                              "border border-zinc-200/80 hover:border-zinc-300 dark:border-zinc-700 dark:hover:border-zinc-600"
                          )}
                        >
                          <Folder />
                          <span className="flex min-w-0 flex-1 flex-col gap-1">
                            <span
                              title={project.name}
                              className="truncate text-sm font-medium"
                            >
                              {project.name}
                            </span>
                            <span className={cx("truncate text-xs", muted)}>
                              {count === undefined
                                ? queries[i]?.isError
                                  ? "PDF count unavailable"
                                  : "Checking PDFs…"
                                : count === 1
                                  ? "1 PDF"
                                  : count + " PDFs"}
                              {project.description &&
                                " · " + project.description}
                            </span>
                          </span>
                          <RiArrowRightSLine
                            className="size-4 shrink-0 text-zinc-400 transition-colors group-hover:text-zinc-800 rtl:rotate-180 dark:group-hover:text-white"
                            aria-hidden
                          />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                {lastPage > 0 && (
                  <div className="mt-4 flex items-center justify-end gap-2 text-xs">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!current}
                      onClick={() => setPage(current - 1)}
                    >
                      Previous
                    </Button>
                    <span className={cx("tabular-nums", muted)}>
                      {current + 1} / {lastPage + 1}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={current === lastPage}
                      onClick={() => setPage(current + 1)}
                    >
                      Next
                    </Button>
                  </div>
                )}
                <div className="mt-10 mb-4">
                  <SectionTitle>
                    {lastPage || query.trim()
                      ? "Recent PDFs in these projects"
                      : "Recent PDFs"}
                  </SectionTitle>
                </div>
                {failed.length > 0 && (
                  <Retry
                    onClick={() => failed.forEach((q) => void q.refetch())}
                  >
                    Some PDFs couldn’t be loaded.
                  </Retry>
                )}
                {recent.length > 0 ? (
                  <DocumentList grid={grid} files={recent} />
                ) : loadingFiles ? (
                  <DocumentListSkeleton count={4} grid={grid} />
                ) : (
                  !failed.length && (
                    <p className={cx("text-[13px]", muted)}>
                      Upload a PDF in a project to see it here.
                    </p>
                  )
                )}
              </>
            )}
          </>
        )}
      </LibraryPage>
    </>
  );
}
