import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  GridViewIcon,
  LeftToRightListBulletIcon,
  Search01Icon,
  Sorting05Icon,
} from "@hugeicons/core-free-icons";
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

export const muted = "text-neutral-500 dark:text-neutral-400";

const SORT_LABELS: Record<Sort, string> = {
  recent: "Newest",
  name: "Name (A–Z)",
};

export function LibraryPage({ children }: { children: ReactNode }) {
  return (
    <div className="@container scrollbar-thin min-h-0 flex-1 overflow-y-auto text-neutral-900 dark:text-neutral-100">
      <div className="mx-auto w-full max-w-[90rem] px-5 pt-4 pb-12 @lg:px-9 @lg:pt-6 @5xl:px-11">
        {children}
      </div>
    </div>
  );
}

/**
 * Minimal abstract folder mark (rule 6.1 & cloudflare.png restraint):
 * subtle Outbox blue hue family without harsh gradients.
 */
export function Folder({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 26"
      fill="none"
      aria-hidden
      className={cx("w-7 shrink-0", className)}
    >
      <path
        d="M2 5.5A3.5 3.5 0 0 1 5.5 2h5.1c1 0 1.9.45 2.5 1.24l1.1 1.42c.4.5.98.84 1.62.84H26.5A3.5 3.5 0 0 1 30 9v10.5H2V5.5Z"
        className="fill-accent-500/80 dark:fill-accent-500/70"
      />
      <rect
        x="1.5"
        y="8.5"
        width="29"
        height="15.5"
        rx="3.5"
        className="fill-accent-100 stroke-accent-500/20 dark:fill-accent-950/90 dark:stroke-accent-400/25"
        strokeWidth="0.75"
      />
      <path
        d="M7 14h10M7 18h6"
        className="stroke-accent-500/45 dark:stroke-accent-300/40"
        strokeWidth="1.5"
        strokeLinecap="round"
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
        <HugeiconsIcon
          icon={Search01Icon}
          size={14}
          strokeWidth={1.7}
          className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-neutral-400"
          aria-hidden
        />
        <Input
          type="search"
          aria-label={label}
          placeholder={label}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          className="h-8 rounded-[9px] border-0 bg-black/[0.04] ps-8 text-[13px] shadow-none placeholder:text-neutral-400 focus-visible:bg-black/[0.055] focus-visible:ring-1 focus-visible:ring-neutral-400/40 dark:bg-white/[0.055] dark:placeholder:text-neutral-500 dark:focus-visible:bg-white/[0.08]"
        />
      </div>
      <div className="flex items-center gap-1.5">
        <Select
          value={sort}
          onValueChange={(value) =>
            onSort(value === "name" ? "name" : "recent")
          }
        >
          <SelectTrigger
            aria-label="Sort by"
            className="h-8 data-[size=default]:h-8 min-w-27 rounded-[9px] border-0 bg-black/[0.04] text-[12.5px] font-medium text-neutral-700 shadow-none hover:bg-black/[0.065] dark:bg-white/[0.055] dark:text-neutral-200 dark:hover:bg-white/[0.085]"
          >
            <HugeiconsIcon
              icon={Sorting05Icon}
              size={14}
              strokeWidth={1.65}
              className="shrink-0 text-neutral-400"
              aria-hidden
            />
            <SelectValue>{(value: Sort) => SORT_LABELS[value]}</SelectValue>
          </SelectTrigger>
          <SelectContent
            align="end"
            alignItemWithTrigger={false}
            className="rounded-xl border border-black/[0.08] bg-white p-1 shadow-lg dark:border-white/[0.08] dark:bg-[#1a1a1a]"
          >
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
          className="h-8 rounded-[9px] border-0 bg-black/[0.04] p-0.5 dark:bg-white/[0.055]"
        >
          <ToggleGroupItem
            value="grid"
            aria-label="Grid view"
            title="Grid view"
            className="h-7 min-w-7 rounded-[7px] group-data-[spacing=0]/toggle-group:rounded-[7px] group-data-horizontal/toggle-group:data-[spacing=0]:first:rounded-[7px] group-data-horizontal/toggle-group:data-[spacing=0]:last:rounded-[7px] px-1.5 group-data-[spacing=0]/toggle-group:px-1.5 text-neutral-500 hover:bg-transparent hover:text-neutral-900 aria-pressed:bg-white aria-pressed:text-neutral-950 aria-pressed:shadow-[0_1px_2px_rgba(0,0,0,0.06)] dark:text-neutral-400 dark:hover:text-neutral-100 dark:aria-pressed:bg-[#262626] dark:aria-pressed:text-neutral-50"
          >
            <HugeiconsIcon
              icon={GridViewIcon}
              size={14}
              strokeWidth={1.65}
              aria-hidden
            />
          </ToggleGroupItem>
          <ToggleGroupItem
            value="list"
            aria-label="List view"
            title="List view"
            className="h-7 min-w-7 rounded-[7px] group-data-[spacing=0]/toggle-group:rounded-[7px] group-data-horizontal/toggle-group:data-[spacing=0]:first:rounded-[7px] group-data-horizontal/toggle-group:data-[spacing=0]:last:rounded-[7px] px-1.5 group-data-[spacing=0]/toggle-group:px-1.5 text-neutral-500 hover:bg-transparent hover:text-neutral-900 aria-pressed:bg-white aria-pressed:text-neutral-950 aria-pressed:shadow-[0_1px_2px_rgba(0,0,0,0.06)] dark:text-neutral-400 dark:hover:text-neutral-100 dark:aria-pressed:bg-[#262626] dark:aria-pressed:text-neutral-50"
          >
            <HugeiconsIcon
              icon={LeftToRightListBulletIcon}
              size={14}
              strokeWidth={1.65}
              aria-hidden
            />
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
    <h2 className="flex items-baseline gap-2 text-[14px] font-medium tracking-[-0.01em] text-neutral-900 dark:text-neutral-100">
      {children}
      {count !== undefined && (
        <span className="text-[12px] font-normal text-neutral-400 tabular-nums dark:text-neutral-500">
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
          ? "grid grid-cols-[repeat(auto-fill,minmax(min(100%,15.5rem),1fr))] gap-2.5 @6xl:grid-cols-4"
          : "divide-y divide-black/[0.05] dark:divide-white/[0.06]"
      }
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className={cx(
            "flex min-h-17 items-center gap-3 p-3",
            grid && "rounded-[12px] bg-black/[0.025] dark:bg-white/[0.035]"
          )}
        >
          <Skeleton className="h-6.5 w-7 shrink-0 rounded-md" />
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
          : "divide-y divide-black/[0.05] dark:divide-white/[0.06]"
      }
    >
      {Array.from({ length: count }, (_, i) =>
        grid ? (
          <div key={i} className="min-w-0">
            <Skeleton className="mb-2 aspect-[1.55] min-h-24 w-full rounded-[12px] @lg:aspect-[1.8]" />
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
      className="divide-y divide-black/[0.05] dark:divide-white/[0.06]"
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
          <Skeleton className="h-6.5 w-7 shrink-0 rounded-md" />
          <Skeleton className="h-7 w-48 max-w-full" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-24 rounded-lg" />
          <Skeleton className="h-8 w-22 rounded-lg" />
        </div>
      </div>
      <div className="mt-9">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-5 w-28" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-44 rounded-lg" />
            <Skeleton className="h-8 w-28 rounded-lg" />
            <Skeleton className="h-8 w-14 rounded-lg" />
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
      className="my-3 flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-rose-500/[0.07] px-3 py-2.5 text-xs text-rose-700 dark:bg-rose-500/[0.12] dark:text-rose-300"
    >
      <div className="flex min-w-0 items-center gap-2">
        <HugeiconsIcon
          icon={AlertCircleIcon}
          size={15}
          strokeWidth={1.7}
          className="shrink-0"
          aria-hidden
        />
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
            className="border-rose-300/60 bg-white text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:bg-transparent dark:text-rose-300 dark:hover:bg-rose-950/50"
          >
            Retry
          </Button>
        )}
      </div>
    </div>
  );
}
