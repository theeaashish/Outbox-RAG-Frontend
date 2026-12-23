"use client";

import { useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  File01Icon,
  Upload01Icon,
} from "@hugeicons/core-free-icons";
import { CloseButton, Label, cx } from "@repo/ui";
import {
  formatFileSize,
  KB_ACCEPT,
  MAX_KB_FILES,
  MAX_KB_FILE_SIZE_MB,
  type SelectedFile,
} from "@/utils";

interface KnowledgeBaseUploaderProps {
  files: SelectedFile[];
  error: string | null;
  disabled?: boolean;
  onFilesSelected: (files: File[]) => void;
  onRemove: (id: string) => void;
  statuses?: Record<string, "uploading" | "uploaded" | "error">;
}

export function KnowledgeBaseUploader({
  files,
  error,
  disabled = false,
  onFilesSelected,
  onRemove,
  statuses = {},
}: KnowledgeBaseUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const openFilePicker = () => {
    if (disabled) return;
    inputRef.current?.click();
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <Label
          htmlFor="kb-upload-input"
          className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
        >
          Knowledge base{" "}
          <span className="font-normal text-zinc-600 dark:text-zinc-400">
            (optional PDF files)
          </span>
        </Label>
        {files.length > 0 && (
          <span className="text-[11px] tabular-nums text-zinc-600 dark:text-zinc-400">
            {files.length}/{MAX_KB_FILES} files
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        id="kb-upload-input"
        type="file"
        accept={KB_ACCEPT}
        multiple
        disabled={disabled}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          if (!disabled && event.target.files?.length) {
            onFilesSelected(Array.from(event.target.files));
          }
          // Allow re-selecting the same file after a failed attempt.
          event.target.value = "";
        }}
      />

      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled || undefined}
        aria-label="Upload PDF knowledge base files"
        onClick={openFilePicker}
        onKeyDown={(event) => {
          if (disabled) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openFilePicker();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragOver(true);
        }}
        onDragLeave={(event) => {
          // dragLeave fires when crossing into child elements — only clear
          // when the pointer actually left the zone.
          if (
            !event.currentTarget.contains(event.relatedTarget as Node | null)
          ) {
            setDragOver(false);
          }
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          if (!disabled && event.dataTransfer.files.length) {
            onFilesSelected(Array.from(event.dataTransfer.files));
          }
        }}
        className={cx(
          "group flex flex-col items-center justify-center gap-2 rounded-[12px] border border-dashed p-5 text-center outline-none transition-colors",
          "focus-visible:border-accent-500 focus-visible:ring-1 focus-visible:ring-accent-500/30 dark:focus-visible:border-accent-400",
          disabled
            ? "cursor-not-allowed border-black/[0.08] bg-black/[0.02] opacity-60 dark:border-white/[0.08] dark:bg-white/[0.02]"
            : dragOver
              ? "cursor-pointer border-accent-500 bg-accent-500/[0.06] dark:border-accent-400 dark:bg-accent-400/[0.08]"
              : "cursor-pointer border-black/[0.12] bg-black/[0.02] hover:border-black/[0.2] hover:bg-black/[0.035] dark:border-white/[0.12] dark:bg-white/[0.025] dark:hover:border-white/[0.2] dark:hover:bg-white/[0.04]"
        )}
      >
        <div className="flex size-8 items-center justify-center rounded-full bg-black/[0.05] text-neutral-500 transition-colors group-hover:text-neutral-900 dark:bg-white/[0.07] dark:text-neutral-400 dark:group-hover:text-neutral-100">
          <HugeiconsIcon
            icon={Upload01Icon}
            size={15}
            strokeWidth={1.7}
            aria-hidden
          />
        </div>
        <div className="flex flex-col gap-0.5">
          <p className="text-[13px] font-medium text-neutral-800 dark:text-neutral-200">
            Drop PDFs here or{" "}
            <span className="text-accent-600 underline underline-offset-2 dark:text-accent-400">
              browse
            </span>
          </p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Up to {MAX_KB_FILE_SIZE_MB} MB each, {MAX_KB_FILES} files max
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-1.5 rounded-[9px] bg-rose-500/[0.08] p-2.5 text-xs text-rose-700 dark:bg-rose-500/[0.12] dark:text-rose-300"
        >
          <HugeiconsIcon
            icon={AlertCircleIcon}
            size={14}
            strokeWidth={1.7}
            className="mt-0.5 shrink-0"
            aria-hidden
          />
          <span>{error}</span>
        </div>
      )}

      {files.length > 0 && (
        <div className="mt-1 flex max-h-36 flex-col gap-1 overflow-y-auto pe-1">
          {files.map(({ id, file }) => (
            <div
              key={id}
              className="flex items-center justify-between rounded-[9px] bg-black/[0.03] px-2.5 py-1.5 dark:bg-white/[0.04]"
            >
              <div className="flex min-w-0 items-center gap-2">
                <HugeiconsIcon
                  icon={File01Icon}
                  size={14}
                  strokeWidth={1.65}
                  className="shrink-0 text-neutral-500 dark:text-neutral-400"
                  aria-hidden
                />
                <span
                  title={file.name}
                  className="truncate text-xs font-medium text-neutral-800 dark:text-neutral-200"
                >
                  {file.name}
                </span>
                <span className="shrink-0 text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400">
                  {formatFileSize(file.size)}
                </span>
                {statuses[id] && (
                  <span
                    className={cx(
                      "shrink-0 text-[11px]",
                      statuses[id] === "error"
                        ? "text-rose-600 dark:text-rose-400"
                        : statuses[id] === "uploaded"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-neutral-500 dark:text-neutral-400"
                    )}
                  >
                    {statuses[id] === "uploading"
                      ? "Uploading…"
                      : statuses[id] === "uploaded"
                        ? "Uploaded"
                        : "Failed"}
                  </span>
                )}
              </div>
              <CloseButton
                size="2xs"
                aria-label={`Remove ${file.name}`}
                disabled={disabled}
                onClick={() => onRemove(id)}
                className="shrink-0"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
