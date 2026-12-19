"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  RiArrowRightSLine,
  RiChat3Line,
  RiEditBoxLine,
  RiErrorWarningLine,
  RiUpload2Line,
} from "@remixicon/react";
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
  useConversations,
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
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-900 dark:border-amber-500/20 dark:text-amber-200"
          >
            <div className="flex min-w-0 items-center gap-2">
              <RiErrorWarningLine
                className="size-4 shrink-0 text-amber-600 dark:text-amber-400"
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
  const chats = useConversations(project.knowledge_base_id);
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
  const sessions = chats.data?.items ?? [];
  const [showAll, setShowAll] = useState(false);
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
            <h1 className="min-w-0 text-2xl font-semibold tracking-tight wrap-anywhere">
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
              onClick={() => setUploadOpen(true)}
              className="px-2.5"
            >
              <RiUpload2Line data-icon="inline-start" aria-hidden />
              Upload PDF
            </Button>
          )}
          <Button
            nativeButton={false}
            variant={empty ? "outline" : "default"}
            render={<Link href={newChatPath(project.id)} />}
            className="px-2.5"
          >
            <RiEditBoxLine data-icon="inline-start" aria-hidden />
            New chat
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
            <Retry onClick={() => void chats.refetch()}>
              Couldn’t load conversations.
            </Retry>
          ) : chats.isLoading ? (
            <ChatListSkeleton count={4} />
          ) : sessions.length === 0 ? (
            <p className={cx("text-[13px]", muted)}>
              Chats you start in this project will appear here.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {sessions.slice(0, showAll ? undefined : 5).map((chat) => {
                const title = formatConversationTitle(chat.title);
                return (
                  <li key={chat.id}>
                    <Link
                      className="flex min-h-11 items-center gap-3 rounded-lg px-2 text-[13px] transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800"
                      href={dashboardConversationPath(project.id, chat.id)}
                    >
                      <RiChat3Line
                        className="size-4 shrink-0 text-zinc-500 dark:text-zinc-400"
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1 truncate" title={title}>
                        {title}
                      </span>
                      <time
                        dateTime={chat.updated_at}
                        className={cx("text-xs tabular-nums", muted)}
                      >
                        {formatRelativeTime(chat.updated_at)}
                      </time>
                      <RiArrowRightSLine
                        className="size-4 shrink-0 text-zinc-400 rtl:rotate-180"
                        aria-hidden
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {sessions.length > 5 && (
            <Button
              type="button"
              variant="link"
              size="sm"
              className="mt-2 h-auto p-0 text-xs"
              aria-expanded={showAll}
              onClick={() => setShowAll(!showAll)}
            >
              {showAll ? "Show fewer chats" : "Show more chats"}
            </Button>
          )}
        </div>
      </section>
    </>
  );
}
