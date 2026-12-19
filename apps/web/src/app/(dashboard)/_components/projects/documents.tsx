import Link from "next/link";
import {
  RiArrowDownSLine,
  RiFilePdf2Line,
  RiLoader4Line,
} from "@remixicon/react";
import { cx } from "@repo/ui";
import type { Document, DocumentStatus } from "@/features/documents";
import { formatFileSize } from "@/utils/file";
import { projectPath } from "@/app/(dashboard)/_lib/project-path";
import { muted } from "./library-tools";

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
        <RiLoader4Line
          className="size-3.5 motion-safe:animate-spin"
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

function PdfSheet() {
  return (
    <span
      aria-hidden
      className="relative block h-17 w-13 drop-shadow-sm transition-transform duration-200 motion-safe:group-hover/file:-translate-y-1"
    >
      <svg
        viewBox="0 0 52 68"
        className="size-full fill-white stroke-zinc-300 dark:fill-zinc-200 dark:stroke-zinc-500"
      >
        <path d="M6 .5h32L51.5 14v48a5.5 5.5 0 0 1-5.5 5.5H6A5.5 5.5 0 0 1 .5 62V6A5.5 5.5 0 0 1 6 .5Z" />
        <path
          className="fill-zinc-100 dark:fill-zinc-300"
          d="M38 .5V10a4 4 0 0 0 4 4h9.5Z"
        />
        <path
          className="stroke-zinc-200 dark:stroke-zinc-400"
          strokeWidth="2.5"
          strokeLinecap="round"
          d="M10 14h17M10 24h32M10 31h32M10 38h21"
        />
      </svg>
      <span className="absolute start-[-0.5rem] bottom-2 rounded-sm bg-red-600 px-1 text-[10px] leading-4 font-bold text-white shadow-xs">
        PDF
      </span>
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
          : "divide-y divide-zinc-100 dark:divide-zinc-800"
      }
    >
      {files.map(({ document: doc, project }) => {
        const selected = doc.id === selectedId;
        const name = doc.filename;
        const date = new Date(doc.created_at).toLocaleDateString(undefined, {
          day: "numeric",
          month: "short",
          year: "numeric",
        });
        const style = cx(
          "group/file cursor-pointer rounded-lg text-start transition-colors",
          grid
            ? "block"
            : "flex min-w-0 items-center gap-3 px-2 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
        );
        const body = (
          <>
            {grid ? (
              <span
                className={cx(
                  "mb-2 flex aspect-[1.55] w-full min-h-24 @lg:aspect-[1.8] items-center justify-center rounded-xl border bg-zinc-50/60 transition-colors group-hover/file:bg-zinc-100/80 dark:bg-zinc-800/40 dark:group-hover/file:bg-zinc-800",
                  selected
                    ? "border-accent-500"
                    : "border-zinc-200/80 dark:border-zinc-700"
                )}
              >
                <PdfSheet />
              </span>
            ) : (
              <RiFilePdf2Line
                aria-hidden
                className="size-5 shrink-0 text-rose-500"
              />
            )}
            <span className="block min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-1">
                <span
                  className="min-w-0 flex-1 truncate text-[13px] font-medium"
                  title={name}
                >
                  {name}
                </span>
                {!project && grid && (
                  <RiArrowDownSLine
                    className="size-4 shrink-0 text-zinc-500 group-open:rotate-180"
                    aria-hidden
                  />
                )}
              </span>
              <span
                className={cx(
                  "mt-1 flex min-w-0 items-center gap-1.5 text-xs",
                  muted
                )}
              >
                <span className="truncate" title={project?.name}>
                  {project?.name ?? formatFileSize(doc.file_size)}
                </span>
                {grid && (
                  <>
                    <span aria-hidden>·</span>
                    <FileStatus status={doc.status} />
                  </>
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
                    "mt-1.5 space-y-1 rounded-md bg-zinc-50 px-2.5 py-2 text-xs leading-relaxed wrap-anywhere dark:bg-zinc-900/60",
                    muted
                  )}
                >
                  <p className="font-medium">{name}</p>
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
