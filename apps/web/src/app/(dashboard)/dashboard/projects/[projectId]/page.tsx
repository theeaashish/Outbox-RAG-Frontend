"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  ArrowRight01Icon,
  Edit02Icon,
  Loading03Icon,
  Message01Icon,
  Upload01Icon,
} from "@hugeicons/core-free-icons";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  cx,
} from "@repo/ui";
import { useProject, type Project } from "@/features/projects";
import {
  useProjectConversations,
  formatConversationTitle,
} from "@/features/conversations";
import { useKnowledgeBaseDocuments } from "@/features/documents";
import { DocumentUploadDropzone } from "@/components/documents";
import { formatRelativeTime } from "@/utils";
import { DashboardHeader } from "@/app/(dashboard)/_components/dashboard-header";
import {
  ChatListSkeleton,
  DocumentListSkeleton,
  Folder,
  LibraryPage,
  LibraryTools,
  ProjectDetailSkeleton,
  Retry,
  SectionTitle,
  muted,
  type Sort,
} from "@/app/(dashboard)/_components/projects/library-tools";
import { DocumentList } from "@/app/(dashboard)/_components/projects/documents";
import { dashboardConversationPath } from "@/app/(dashboard)/_lib/conversation-path";
import { newChatPath, projectsPath } from "@/app/(dashboard)/_lib/project-path";

export default function ProjectPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: project, isLoading, isError, refetch } = useProject(projectId);
  return (
    <>
      <DashboardHeader
        items={[
          { label: "Projects", href: projectsPath },
          { label: project?.name ?? "Project", current: true },
        ]}
      />
      <LibraryPage>
        {project ? (
          <ProjectContent key={project.id} project={project} />
        ) : isLoading ? (
          <ProjectDetailSkeleton />
        ) : (
          <Retry
            onClick={isError ? () => void refetch() : undefined}
            action={
              <Button
                nativeButton={false}
                variant="outline"
                size="sm"
                render={<Link href={projectsPath} />}
              >
                Back to projects
              </Button>
            }
          >
            {isError
              ? "Couldn’t load this project. Please try again."
              : "This project wasn’t found or may have been deleted."}
          </Retry>
        )}
      </LibraryPage>
    </>
  );
}

function UploadPdfDialog({
  open,
  onOpenChange,
  project,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project;
}) {
  const [uploading, setUploading] = useState(false);
  const [confirmingClose, setConfirmingClose] = useState(false);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && uploading) {
        setConfirmingClose(true);
        return;
      }
      setConfirmingClose(false);
      onOpenChange(nextOpen);
    },
    [uploading, onOpenChange]
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="pe-6">
          <DialogTitle>Upload PDF</DialogTitle>
          <DialogDescription>
            Add a PDF to {project.name} so answers can cite its contents.
          </DialogDescription>
        </DialogHeader>

        {confirmingClose && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-500/10 p-2.5 text-xs text-amber-900 dark:text-amber-200"
          >
            <div className="flex min-w-0 items-center gap-2">
              <HugeiconsIcon
                icon={AlertCircleIcon}
                size={15}
                strokeWidth={1.7}
                className="shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden
              />
              <span>Upload in progress. Closing will cancel it.</span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirmingClose(false)}
              >
                Keep uploading
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => {
                  setConfirmingClose(false);
                  onOpenChange(false);
                }}
              >
                Cancel &amp; close
              </Button>
            </div>
          </div>
        )}

        <DocumentUploadDropzone
          knowledgeBaseId={project.knowledge_base_id}
          onUploadingChange={(active) => {
            setUploading(active);
            if (!active) setConfirmingClose(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function ProjectContent({ project }: { project: Project }) {
  const selected = useSearchParams().get("file") ?? undefined;
  const documents = useKnowledgeBaseDocuments(project.knowledge_base_id);
  const chats = useProjectConversations(project.knowledge_base_id);
  const [grid, setGrid] = useState(true);
  const [sort, setSort] = useState<Sort>("recent");
  const [query, setQuery] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const docs = documents.data?.results;
  const empty = docs?.length === 0;
  const trimmedQuery = query.trim().toLowerCase();
  const files = useMemo(
    () =>
      (docs ?? [])
        .filter((doc) => doc.filename.toLowerCase().includes(trimmedQuery))
        .sort((a, b) =>
          sort === "name"
            ? a.filename.localeCompare(b.filename)
            : Date.parse(b.created_at) - Date.parse(a.created_at)
        ),
    [docs, trimmedQuery, sort]
  );
  const sessions = chats.conversations;
  const hasSelected = Boolean(
    selected && docs?.some((doc) => doc.id === selected)
  );
  useEffect(() => {
    if (hasSelected)
      document
        .getElementById("file-" + selected)
        ?.scrollIntoView({ block: "nearest" });
  }, [selected, hasSelected]);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-[1_1_18rem]">
          <div className="flex items-center gap-3">
            <Folder />
            <h1 className="min-w-0 text-[22px] font-medium tracking-[-0.025em] wrap-anywhere text-neutral-900 dark:text-neutral-100">
              {project.name}
            </h1>
          </div>
          {project.description && (
            <p
              className={cx(
                "mt-2 max-w-prose text-[13px] leading-relaxed wrap-anywhere",
                muted
              )}
            >
              {project.description}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!empty && (
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setUploadOpen(true)}
              className="h-[30px] gap-1.5 rounded-lg px-3 text-[13px]"
            >
              <HugeiconsIcon
                icon={Upload01Icon}
                size={14}
                strokeWidth={1.75}
                aria-hidden
              />
              <span>Upload PDF</span>
            </Button>
          )}
          <Button
            nativeButton={false}
            variant={empty ? "outline" : "default"}
            size="lg"
            render={<Link href={newChatPath(project.id)} />}
            className="h-[30px] gap-1.5 rounded-lg px-3 text-[13px]"
          >
            <HugeiconsIcon
              icon={Edit02Icon}
              size={14}
              strokeWidth={1.75}
              aria-hidden
            />
            <span>New chat</span>
          </Button>
        </div>
      </div>

      <UploadPdfDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        project={project}
      />

      <section className="mt-9">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <SectionTitle count={docs ? files.length : undefined}>
            Project files
          </SectionTitle>
          {Boolean(docs?.length) && (
            <LibraryTools
              label="Search PDFs"
              query={query}
              onQuery={setQuery}
              grid={grid}
              onGrid={setGrid}
              sort={sort}
              onSort={setSort}
            />
          )}
        </div>
        {empty && (
          <div className="mb-5">
            <p className={cx("mb-3 text-[13px]", muted)}>
              Add a PDF so answers can cite its contents.
            </p>
            <DocumentUploadDropzone
              knowledgeBaseId={project.knowledge_base_id}
            />
          </div>
        )}
        {documents.isLoading && <DocumentListSkeleton count={4} grid={grid} />}
        {documents.isError && (
          <Retry onClick={() => void documents.refetch()}>
            Couldn’t load PDFs.
          </Retry>
        )}
        {files.length > 0 ? (
          <DocumentList
            files={files.map((document) => ({ document }))}
            grid={grid}
            selectedId={selected}
          />
        ) : (
          !!docs?.length && (
            <p className={cx("text-xs", muted)}>
              No matching PDFs.{" "}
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
          )
        )}
      </section>
      <section className="mt-10">
        <SectionTitle>Recent chats</SectionTitle>
        <div className="mt-3">
          {chats.isError ? (
            <Retry onClick={() => void chats.retry()}>
              Couldn’t load conversations.
            </Retry>
          ) : chats.isLoading ? (
            <ChatListSkeleton count={4} />
          ) : sessions.length === 0 ? (
            <p className={cx("text-[13px]", muted)}>
              Chats you start in this project will appear here.
            </p>
          ) : (
            <ul className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {sessions.map((chat) => {
                const title = formatConversationTitle(chat.title);
                return (
                  <li key={chat.id}>
                    <Link
                      className="flex min-h-10.5 items-center gap-3 rounded-[9px] px-2 text-[13px] transition-colors hover:bg-black/[0.035] dark:hover:bg-white/[0.045]"
                      href={dashboardConversationPath(project.id, chat.id)}
                    >
                      <HugeiconsIcon
                        icon={Message01Icon}
                        size={15}
                        strokeWidth={1.65}
                        className="shrink-0 text-neutral-400 dark:text-neutral-500"
                        aria-hidden
                      />
                      <span
                        className="min-w-0 flex-1 truncate text-neutral-900 dark:text-neutral-100"
                        title={title}
                      >
                        {title}
                      </span>
                      <time
                        dateTime={chat.updated_at}
                        className={cx("text-xs tabular-nums", muted)}
                      >
                        {formatRelativeTime(chat.updated_at)}
                      </time>
                      <HugeiconsIcon
                        icon={ArrowRight01Icon}
                        size={14}
                        strokeWidth={1.7}
                        className="shrink-0 text-neutral-400 rtl:rotate-180"
                        aria-hidden
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {(chats.hasMore || chats.canShowLess) && (
            <div className="mt-3 flex flex-wrap items-center gap-4 px-2">
              {chats.hasMore && (
                <button
                  type="button"
                  disabled={chats.isFetching}
                  onClick={() => void chats.loadMore()}
                  className={cx(
                    "inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400/60 focus-visible:rounded-sm disabled:cursor-wait disabled:opacity-50",
                    chats.isLoadMoreError
                      ? "text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300"
                      : "text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
                  )}
                >
                  {chats.isLoadingMore && (
                    <HugeiconsIcon
                      icon={Loading03Icon}
                      size={13}
                      strokeWidth={1.75}
                      className="shrink-0 motion-safe:animate-spin"
                      aria-hidden
                    />
                  )}
                  <span>
                    {chats.isLoadingMore
                      ? "Loading…"
                      : chats.isLoadMoreError
                        ? "Retry loading more"
                        : "Show more chats"}
                  </span>
                </button>
              )}
              {chats.canShowLess && (
                <button
                  type="button"
                  disabled={chats.isFetching}
                  onClick={chats.showLess}
                  className="cursor-pointer text-[12.5px] font-medium text-neutral-500 transition-colors hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400/60 focus-visible:rounded-sm disabled:cursor-wait disabled:opacity-50 dark:text-neutral-400 dark:hover:text-neutral-100"
                >
                  Show fewer chats
                </button>
              )}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
