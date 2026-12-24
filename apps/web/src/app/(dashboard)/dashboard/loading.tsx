import { HugeiconsIcon } from "@hugeicons/react";
import { Loading03Icon } from "@hugeicons/core-free-icons";

export default function Loading() {
  return (
    <div
      role="status"
      className="flex flex-1 flex-col items-center justify-center gap-2.5 px-6 text-center"
    >
      <HugeiconsIcon
        icon={Loading03Icon}
        size={18}
        strokeWidth={1.75}
        className="text-neutral-400 motion-safe:animate-spin dark:text-neutral-500"
        aria-hidden
      />
      <p className="text-[13px] text-neutral-500 dark:text-neutral-400">
        Loading workspace…
      </p>
    </div>
  );
}
