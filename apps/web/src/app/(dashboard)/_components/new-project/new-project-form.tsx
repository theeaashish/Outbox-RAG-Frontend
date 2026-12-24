"use client";

import { useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { AlertCircleIcon } from "@hugeicons/core-free-icons";
import { projectPath, projectsPath } from "@/app/(dashboard)/_lib/project-path";
import { Input, Label, Textarea, Button, cx } from "@repo/ui";
import { validateKbFiles, type SelectedFile } from "@/utils";
import { KnowledgeBaseUploader } from "./knowledge-base-uploader";
import {
  useCreateProject,
  useUpdateProject,
  type Project,
} from "@/features/projects";
import { useUploadDocument } from "@/features/documents";

interface FormValues {
  name: string;
  description: string;
}

const MAX_NAME_LENGTH = 60;
const MAX_DESCRIPTION_LENGTH = 280;
const CONCURRENT_UPLOAD_LIMIT = 3;

const EMPTY_FORM: FormValues = { name: "", description: "" };

function normalizeProjectName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

function counterTone(length: number, max: number): string {
  if (length >= max) return "font-medium text-rose-600 dark:text-rose-400";
  if (length >= Math.floor(max * 0.85))
    return "text-amber-600 dark:text-amber-400";
  return "text-zinc-500 dark:text-zinc-400";
}

async function uploadFiles(
  files: SelectedFile[],
  upload: (file: SelectedFile) => Promise<boolean>
) {
  const queue = files.values();
  const workers = Array.from(
    { length: Math.min(CONCURRENT_UPLOAD_LIMIT, files.length) },
    async () => {
      let failed = false;
      for (const file of queue) {
        if (!(await upload(file))) failed = true;
      }
      return failed;
    }
  );
  return (await Promise.all(workers)).some(Boolean);
}

export function NewProjectForm() {
  const router = useRouter();
  const {
    error: createProjectError,
    isPending: createProjectPending,
    mutateAsync: createProjectAsync,
  } = useCreateProject();
  const {
    error: updateProjectError,
    isPending: updateProjectPending,
    mutateAsync: updateProjectAsync,
  } = useUpdateProject();
  const { mutateAsync: uploadDocumentAsync } = useUploadDocument();

  const [files, setFiles] = useState<SelectedFile[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploadStatuses, setUploadStatuses] = useState<
    Record<string, "uploading" | "uploaded" | "error">
  >({});
  const [isUploading, setIsUploading] = useState(false);
  const [savedProject, setSavedProject] = useState<Project | null>(null);
  const submittingRef = useRef(false);

  const isBusy = createProjectPending || updateProjectPending || isUploading;

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: EMPTY_FORM,
    mode: "onChange",
  });

  const [nameValue, descriptionValue] = useWatch({
    control,
    name: ["name", "description"],
  });

  const handleFilesSelected = (incoming: File[]) => {
    if (isBusy) return;
    const { accepted, rejections } = validateKbFiles(incoming, files.length);
    setFileError(rejections.join(" ") || null);
    if (accepted.length > 0) setFiles((prev) => [...prev, ...accepted]);
  };

  const removeFile = (id: string) => {
    if (isBusy) return;
    setFiles((prev) => prev.filter((f) => f.id !== id));
    setUploadStatuses((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setFileError(null);
  };

  const close = () => {
    if (isBusy) return;
    router.push(savedProject ? projectPath(savedProject.id) : projectsPath);
  };

  const onSubmit = async (values: FormValues) => {
    if (submittingRef.current) return;
    const name = normalizeProjectName(values.name);
    if (!name || name.length > MAX_NAME_LENGTH) return;
    const description = values.description.trim() || null;
    if (description && description.length > MAX_DESCRIPTION_LENGTH) return;

    const createInput = { name, description: description ?? undefined };
    const needsUpdate =
      savedProject &&
      (savedProject.name !== name || savedProject.description !== description);
    submittingRef.current = true;
    setFileError(null);
    setIsUploading(true);

    try {
      let project = savedProject;
      if (!project) {
        project = await createProjectAsync(createInput);
      } else if (needsUpdate) {
        project = await updateProjectAsync({
          projectId: project.id,
          input: { name, description },
        });
      }
      setSavedProject(project);
      const { id, knowledge_base_id: knowledgeBaseId } = project;

      const pendingFiles = files.filter(
        (selected) => uploadStatuses[selected.id] !== "uploaded"
      );

      const hasUploadFailure = await uploadFiles(
        pendingFiles,
        async (selected) => {
          setUploadStatuses((current) => ({
            ...current,
            [selected.id]: "uploading",
          }));
          try {
            await uploadDocumentAsync({ knowledgeBaseId, file: selected.file });
            setUploadStatuses((current) => ({
              ...current,
              [selected.id]: "uploaded",
            }));
          } catch {
            setUploadStatuses((current) => ({
              ...current,
              [selected.id]: "error",
            }));
            return false;
          }
          return true;
        }
      );

      if (!hasUploadFailure) {
        router.replace(projectPath(id));
      } else {
        setFileError(
          "Project saved. Retry the failed uploads or open the project to continue."
        );
      }
    } catch {
      // The mutation error is rendered inline and the form stays open.
    }
    submittingRef.current = false;
    setIsUploading(false);
  };

  return (
    <form
      onSubmit={(event) => void handleSubmit(onSubmit)(event)}
      className="mt-7 flex flex-col gap-6"
    >
      {/* Project name */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label
            htmlFor="project-name"
            className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Project name <span className="text-red-500">*</span>
          </Label>
          <span
            className={cx(
              "text-[11px] tabular-nums",
              counterTone(nameValue.length, MAX_NAME_LENGTH)
            )}
          >
            {nameValue.length}/{MAX_NAME_LENGTH}
          </span>
        </div>
        <Input
          id="project-name"
          type="text"
          maxLength={MAX_NAME_LENGTH}
          autoComplete="off"
          placeholder="e.g. Literature review"
          aria-required="true"
          aria-invalid={errors.name ? "true" : undefined}
          aria-describedby={errors.name ? "project-name-error" : undefined}
          disabled={isBusy}
          {...register("name", {
            required: "Project name is required",
            validate: {
              notBlank: (v) =>
                normalizeProjectName(v).length > 0 ||
                "Project name cannot be empty",
              withinLength: (v) =>
                normalizeProjectName(v).length <= MAX_NAME_LENGTH ||
                `Project name must be ${MAX_NAME_LENGTH} characters or less`,
            },
          })}
        />
        {errors.name && (
          <p
            id="project-name-error"
            role="alert"
            className="text-[11px] text-red-600 dark:text-red-400"
          >
            {errors.name.message}
          </p>
        )}
      </div>

      {/* Description */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <Label
            htmlFor="project-description"
            className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Description{" "}
            <span className="font-normal text-zinc-600 dark:text-zinc-400">
              (optional)
            </span>
          </Label>
          <span
            className={cx(
              "text-[11px] tabular-nums",
              counterTone(descriptionValue.length, MAX_DESCRIPTION_LENGTH)
            )}
          >
            {descriptionValue.length}/{MAX_DESCRIPTION_LENGTH}
          </span>
        </div>
        <Textarea
          id="project-description"
          rows={3}
          maxLength={MAX_DESCRIPTION_LENGTH}
          placeholder="What will you use this project for?"
          aria-invalid={errors.description ? "true" : undefined}
          aria-describedby={
            errors.description ? "project-description-error" : undefined
          }
          className="resize-y"
          disabled={isBusy}
          {...register("description", {
            maxLength: {
              value: MAX_DESCRIPTION_LENGTH,
              message: `Description must be ${MAX_DESCRIPTION_LENGTH} characters or less`,
            },
          })}
        />
        {errors.description && (
          <p
            id="project-description-error"
            role="alert"
            className="text-[11px] text-red-600 dark:text-red-400"
          >
            {errors.description.message}
          </p>
        )}
      </div>

      {/* Knowledge base upload */}
      <KnowledgeBaseUploader
        files={files}
        error={fileError}
        disabled={isBusy}
        onFilesSelected={handleFilesSelected}
        onRemove={removeFile}
        statuses={uploadStatuses}
      />

      {(createProjectError instanceof Error ||
        updateProjectError instanceof Error) && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[10px] bg-rose-500/[0.08] px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/[0.12] dark:text-rose-300"
        >
          <HugeiconsIcon
            icon={AlertCircleIcon}
            size={14}
            strokeWidth={1.7}
            className="mt-0.5 shrink-0"
            aria-hidden
          />
          <span className="min-w-0 wrap-anywhere">
            {createProjectError?.message || updateProjectError?.message}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={close}
          disabled={isBusy}
          className="h-[30px] rounded-lg px-3 text-[13px]"
        >
          {savedProject ? "Open project" : "Cancel"}
        </Button>
        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting || isBusy}
          className="h-[30px] rounded-lg px-3 text-[13px]"
        >
          {isBusy
            ? createProjectPending
              ? "Creating project…"
              : "Saving…"
            : savedProject
              ? "Retry upload"
              : "Create project"}
        </Button>
      </div>
    </form>
  );
}
