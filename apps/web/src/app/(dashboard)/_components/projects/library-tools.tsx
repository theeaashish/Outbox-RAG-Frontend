import {
  RiArrowUpDownLine,
  RiErrorWarningLine,
  RiLayoutGridLine,
  RiListCheck,
  RiSearchLine,
} from "@remixicon/react";
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  ToggleGroup,
  ToggleGroupItem,
  cx,
} from "@repo/ui";
import type { ReactNode } from "react";

export const muted = "text-zinc-600 dark:text-zinc-400";

const SORT_LABELS: Record<Sort, string> = {
  recent: "Newest",
  name: "Name (A–Z)",
};

export function LibraryPage({ children }: { children: ReactNode }) {
  return (
    <div className="@container scrollbar-thin min-h-0 flex-1 overflow-y-auto text-zinc-900 dark:text-zinc-100">
      <div className="mx-auto w-full max-w-[100rem] px-4 pt-3 pb-12 @lg:px-8 @lg:pt-5 @5xl:px-10">
        {children}
      </div>
    </div>
  );
}

export function Folder({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 28"
      aria-hidden
      className={cx("w-8 shrink-0", className)}
    >
      <path
        fill="currentColor"
        className="text-accent-600 dark:text-accent-500"
        d="M2 6a4 4 0 0 1 4-4h6c2 0 3 3.5 5 3.5h9a4 4 0 0 1 4 4V21H2Z"
      />
      <rect
        x="5"
        y="8"
        width="22"
        height="12"
        rx="1.5"
        className="fill-accent-100"
      />
      <path
        className="fill-sky-400 dark:fill-sky-500"
        d="M1 13a3 3 0 0 1 3-3h24a3 3 0 0 1 3 3l-1.6 9a4.5 4.5 0 0 1-4.5 4H7.1a4.5 4.5 0 0 1-4.5-4Z"
      />
    </svg>
  );
}

export type Sort = "recent" | "name";
export function LibraryTools({
  label,
  query,
  onQuery,
  grid,
  onGrid,
  sort,
  onSort,
}: {
  label: string;
  query: string;
  onQuery: (v: string) => void;
  grid: boolean;
  onGrid: (v: boolean) => void;
  sort: Sort;
  onSort: (v: Sort) => void;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <div className="relative min-w-0 flex-[1_1_11rem]">
        <RiSearchLine
          className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          aria-label={label}
          placeholder={label}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          className="ps-7"
        />
      </div>
      <div className="flex items-center gap-2">
        <Select
          value={sort}
          onValueChange={(value) =>
            onSort(value === "name" ? "name" : "recent")
          }
        >
          <SelectTrigger
            aria-label="Sort by"
            className="min-w-28 bg-background text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200"
          >
            <RiArrowUpDownLine
              className="size-3.5 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <SelectValue>{(value: Sort) => SORT_LABELS[value]}</SelectValue>
          </SelectTrigger>
          <SelectContent align="end" alignItemWithTrigger={false}>
            <SelectItem value="recent">Newest first</SelectItem>
            <SelectItem value="name">Name (A–Z)</SelectItem>
          </SelectContent>
        </Select>
        <ToggleGroup
          aria-label="View"
          spacing={0}
          value={[grid ? "grid" : "list"]}
          onValueChange={(nextValue) => {
            const selected = nextValue[nextValue.length - 1];
            if (selected === "grid") onGrid(true);
            else if (selected === "list") onGrid(false);
          }}
          className="h-7 rounded-md border border-input bg-muted/60 p-0.5"
        >
          <ToggleGroupItem
            value="grid"
            aria-label="Grid view"
            title="Grid view"
            className="h-5.5 min-w-6 rounded-sm px-1.5 text-muted-foreground hover:bg-transparent hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs dark:aria-pressed:bg-zinc-700"
          >
            <RiLayoutGridLine className="size-3.5" aria-hidden />
          </ToggleGroupItem>
          <ToggleGroupItem
            value="list"
            aria-label="List view"
            title="List view"
            className="h-5.5 min-w-6 rounded-sm px-1.5 text-muted-foreground hover:bg-transparent hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs dark:aria-pressed:bg-zinc-700"
          >
            <RiListCheck className="size-3.5" aria-hidden />
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
    </div>
  );
}

export function SectionTitle({
  children,
  count,
}: {
  children: ReactNode;
  count?: number;
}) {
  return (
    <h2 className="flex items-baseline gap-2 text-sm font-semibold">
      {children}
      {count !== undefined && (
        <span className="text-xs font-normal text-zinc-500 tabular-nums dark:text-zinc-400">
          {count}
        </span>
      )}
    </h2>
  );
}

export function LibraryLoading() {
  return <ProjectCardsSkeleton />;
}

export function ProjectCardsSkeleton({
  count = 4,
  grid = true,
}: {
  count?: number;
  grid?: boolean;
}) {
  return (
    <div
      role="status"
      aria-label="Loading projects"
      className={
        grid
          ? "grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-3 @6xl:grid-cols-4"
          : "divide-y divide-zinc-100 dark:divide-zinc-800"
      }
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className={cx(
            "flex min-h-18 items-center gap-3 p-3",
            grid && "rounded-xl border border-zinc-200/80 dark:border-zinc-800"
          )}
        >
          <Skeleton className="h-7 w-8 shrink-0 rounded-md" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DocumentListSkeleton({
  count = 4,
  grid = true,
}: {
  count?: number;
  grid?: boolean;
}) {
  return (
    <div
      role="status"
      aria-label="Loading PDFs"
      className={
        grid
          ? "grid grid-cols-2 items-start gap-x-3 gap-y-5 @sm:gap-x-4 @sm:gap-y-6 @lg:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] @4xl:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))]"
          : "divide-y divide-zinc-100 dark:divide-zinc-800"
      }
    >
      {Array.from({ length: count }, (_, i) =>
        grid ? (
          <div key={i} className="min-w-0">
            <Skeleton className="mb-2 aspect-[1.55] min-h-24 w-full rounded-xl @lg:aspect-[1.8]" />
            <Skeleton className="h-3.5 w-4/5" />
            <Skeleton className="mt-1.5 h-3 w-1/2" />
          </div>
        ) : (
          <div key={i} className="flex min-w-0 items-center gap-3 px-2 py-3">
            <Skeleton className="size-5 shrink-0 rounded-sm" />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-1/4" />
            </div>
            <Skeleton className="h-3 w-12 shrink-0" />
          </div>
        )
      )}
    </div>
  );
}

export function ChatListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading conversations"
      className="divide-y divide-zinc-100 dark:divide-zinc-800"
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex min-h-11 items-center gap-3 px-2">
          <Skeleton className="size-4 shrink-0 rounded-full" />
          <Skeleton className={cx("h-3.5", i % 2 === 0 ? "w-1/2" : "w-2/5")} />
          <Skeleton className="ms-auto h-3 w-10 shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function ProjectDetailSkeleton() {
  return (
    <div role="status" aria-label="Loading project">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-[1_1_18rem] items-center gap-3">
          <Skeleton className="h-7 w-8 shrink-0 rounded-md" />
          <Skeleton className="h-7 w-48 max-w-full" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-7 w-24 rounded-md" />
          <Skeleton className="h-7 w-22 rounded-md" />
        </div>
      </div>
      <div className="mt-9">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-5 w-28" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-7 w-44 rounded-md" />
            <Skeleton className="h-7 w-28 rounded-md" />
            <Skeleton className="h-7 w-14 rounded-md" />
          </div>
        </div>
        <DocumentListSkeleton count={4} />
      </div>
      <div className="mt-10">
        <Skeleton className="mb-3 h-5 w-28" />
        <ChatListSkeleton count={3} />
      </div>
    </div>
  );
}

export function Retry({
  onClick,
  children,
  action,
}: {
  onClick?: () => void;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      role="alert"
      className="my-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200/80 bg-rose-50/60 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300"
    >
      <div className="flex min-w-0 items-center gap-2">
        <RiErrorWarningLine className="size-4 shrink-0" aria-hidden />
        <span className="min-w-0 wrap-anywhere">{children}</span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {action}
        {onClick && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClick}
            className="border-rose-200 bg-white text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:bg-transparent dark:text-rose-300 dark:hover:bg-rose-950/50"
          >
            Retry
          </Button>
        )}
      </div>
    </div>
  );
}
