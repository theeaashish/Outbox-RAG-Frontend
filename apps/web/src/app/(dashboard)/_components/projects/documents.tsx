import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  File01Icon,
  Loading03Icon,
} from "@hugeicons/core-free-icons";
import { cx } from "@repo/ui";
import type { Document, DocumentStatus } from "@/features/documents";
import { formatFileSize } from "@/utils/file";
import { projectPath } from "@/app/(dashboard)/_lib/project-path";
import { muted } from "./library-tools";

const documentDate = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const statusNames: Record<DocumentStatus, string> = {
  ready: "Ready",
  processing: "Indexing",
  pending: "Queued",
  uploading: "Uploading",
  failed: "Failed",
};

export function FileStatus({ status }: { status: DocumentStatus }) {
  const busy = status !== "ready" && status !== "failed";
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 text-xs",
        busy
          ? "text-amber-700 dark:text-amber-400"
          : status === "failed"
            ? "text-rose-700 dark:text-rose-400"
            : muted
      )}
    >
      {busy ? (
        <HugeiconsIcon
          icon={Loading03Icon}
          size={13}
          strokeWidth={1.8}
          className="motion-safe:animate-spin"
          aria-hidden
        />
      ) : (
        <span
          className={cx(
            "size-1.5 rounded-full",
            status === "ready" ? "bg-emerald-500" : "bg-rose-500"
          )}
          aria-hidden
        />
      )}
      {statusNames[status]}
    </span>
  );
}

/** Minimal symmetrical PDF sheet inspired by cloudflare.png (rule 6.1). */
function PdfSheet() {
  return (
    <span
      aria-hidden
      className="relative block h-16 w-12.5 transition-transform duration-200 motion-safe:group-hover/file:-translate-y-0.5"
    >
      <svg viewBox="0 0 50 64" fill="none" className="size-full">
        <path
          d="M6 .75h28.5L49.25 15.5V58a5.25 5.25 0 0 1-5.25 5.25H6A5.25 5.25 0 0 1 .75 58V6A5.25 5.25 0 0 1 6 .75Z"
          className="fill-white stroke-black/[0.08] dark:fill-[#222222] dark:stroke-white/[0.1]"
          strokeWidth="1"
        />
        <path
          d="M34.5 1v10.5a4 4 0 0 0 4 4H49"
          className="fill-black/[0.03] stroke-black/[0.07] dark:fill-white/[0.05] dark:stroke-white/[0.08]"
          strokeWidth="1"
        />
        <path
          d="M11 25h18M11 33h28M11 41h24M11 49h14"
          className="stroke-neutral-300 dark:stroke-neutral-600"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export interface LibraryFile {
  document: Document;
  project?: { id: string; name: string };
}

export function DocumentList({
  files,
  grid = false,
  selectedId,
}: {
  files: LibraryFile[];
  grid?: boolean;
  selectedId?: string;
}) {
  return (
    <ul
      className={
        grid
          ? "grid grid-cols-2 items-start gap-x-3 gap-y-5 @sm:gap-x-4 @sm:gap-y-6 @lg:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] @4xl:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))]"
          : "divide-y divide-black/[0.05] dark:divide-white/[0.06]"
      }
    >
      {files.map(({ document: doc, project }) => {
        const selected = doc.id === selectedId;
        const name = doc.filename;
        const date = documentDate.format(new Date(doc.created_at));
        const style = cx(
          "group/file cursor-pointer rounded-[10px] text-start transition-colors",
          grid
            ? "block"
            : "flex min-w-0 items-center gap-3 px-2 py-2.5 hover:bg-black/[0.035] dark:hover:bg-white/[0.045]"
        );
        const body = (
          <>
            {grid ? (
              <span
                className={cx(
                  "mb-2 flex aspect-[1.55] w-full min-h-24 @lg:aspect-[1.8] items-center justify-center rounded-[12px] transition-colors",
                  selected
                    ? "bg-accent-500/[0.08] ring-1 ring-accent-500/50 dark:bg-accent-400/[0.12]"
                    : "bg-black/[0.03] group-hover/file:bg-black/[0.05] dark:bg-white/[0.035] dark:group-hover/file:bg-white/[0.06]"
                )}
              >
                <PdfSheet />
              </span>
            ) : (
              <HugeiconsIcon
                icon={File01Icon}
                size={16}
                strokeWidth={1.65}
                aria-hidden
                className="shrink-0 text-neutral-400 dark:text-neutral-500"
              />
            )}
            <span className="block min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-1">
                <span
                  className="min-w-0 flex-1 truncate text-[13px] font-medium text-neutral-900 dark:text-neutral-100"
                  title={name}
                >
                  {name}
                </span>
                {!project && grid && (
                  <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    size={14}
                    strokeWidth={1.7}
                    className="shrink-0 text-neutral-400 transition-transform group-open:rotate-180"
                    aria-hidden
                  />
                )}
              </span>
              <span
                className={cx(
                  "mt-0.5 flex min-w-0 items-center gap-2 text-xs",
                  muted
                )}
              >
                <span className="truncate" title={project?.name}>
                  {project?.name ?? formatFileSize(doc.file_size)}
                </span>
                {grid && doc.status !== "ready" && (
                  <FileStatus status={doc.status} />
                )}
              </span>
            </span>
            {!grid && <FileStatus status={doc.status} />}
          </>
        );
        return (
          <li
            key={doc.id}
            id={project ? undefined : "file-" + doc.id}
            className="min-w-0 scroll-mt-4"
          >
            {project ? (
              <Link
                className={style}
                href={
                  projectPath(project.id) +
                  "?file=" +
                  encodeURIComponent(doc.id) +
                  "#file-" +
                  encodeURIComponent(doc.id)
                }
              >
                {body}
              </Link>
            ) : (
              <details
                open={selected || doc.status === "failed"}
                className="group"
              >
                <summary
                  className={cx(
                    style,
                    "list-none [&::-webkit-details-marker]:hidden"
                  )}
                >
                  {body}
                </summary>
                <div
                  className={cx(
                    "mt-1.5 space-y-1 rounded-[8px] bg-black/[0.03] px-2.5 py-2 text-xs leading-relaxed wrap-anywhere dark:bg-white/[0.04]",
                    muted
                  )}
                >
                  <p className="font-medium text-neutral-800 dark:text-neutral-200">
                    {name}
                  </p>
                  <p>Added {date}</p>
                  {doc.status === "failed" && (
                    <p className="text-rose-700 dark:text-rose-400">
                      {doc.last_error ||
                        "Indexing failed. Try uploading the PDF again."}
                    </p>
                  )}
                  {doc.status === "ready" && (
                    <p>Available for citations in this project.</p>
                  )}
                </div>
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
}
