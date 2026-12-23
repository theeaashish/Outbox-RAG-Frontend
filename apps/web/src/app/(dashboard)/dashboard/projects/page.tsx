"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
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
        <div className="mt-1 flex flex-wrap items-center justify-between gap-4 @lg:mt-3">
          <h1 className="text-[22px] font-medium tracking-[-0.025em] text-neutral-900 dark:text-neutral-100">
            Projects
          </h1>
          <Button
            nativeButton={false}
            size="lg"
            render={<Link href={newProjectPath} />}
            className="h-[30px] gap-1.5 rounded-lg px-3 text-[13px]"
          >
            <HugeiconsIcon
              icon={Add01Icon}
              size={14}
              strokeWidth={1.9}
              aria-hidden
            />
            <span>Create project</span>
          </Button>
        </div>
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
              size="lg"
              render={<Link href={newProjectPath} />}
              className="mt-1 h-[30px] gap-1.5 rounded-lg px-3 text-[13px]"
            >
              <HugeiconsIcon
                icon={Add01Icon}
                size={14}
                strokeWidth={1.9}
                aria-hidden
              />
              <span>Create project</span>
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
                      ? "grid grid-cols-[repeat(auto-fill,minmax(min(100%,15.5rem),1fr))] gap-2.5 @6xl:grid-cols-4"
                      : "divide-y divide-black/[0.05] dark:divide-white/[0.06]"
                  }
                >
                  {visible.map((project, i) => {
                    const count = queries[i]?.data?.results.length;
                    return (
                      <li key={project.id} className="min-w-0">
                        <Link
                          href={projectPath(project.id)}
                          className={cx(
                            "group flex min-h-17 items-center gap-3 rounded-[12px] p-3 transition-colors",
                            grid
                              ? "bg-black/[0.025] hover:bg-black/[0.05] dark:bg-white/[0.035] dark:hover:bg-white/[0.06]"
                              : "hover:bg-black/[0.035] dark:hover:bg-white/[0.045]"
                          )}
                        >
                          <Folder />
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span
                              title={project.name}
                              className="truncate text-[13.5px] font-medium text-neutral-900 dark:text-neutral-100"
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
                            </span>
                          </span>
                          <HugeiconsIcon
                            icon={ArrowRight01Icon}
                            size={15}
                            strokeWidth={1.7}
                            className="shrink-0 text-neutral-400 transition-colors group-hover:text-neutral-900 rtl:rotate-180 dark:group-hover:text-neutral-100"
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
