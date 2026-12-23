const STACK = [
  "FastAPI",
  "PostgreSQL",
  "pgvector",
  "Redis",
  "Celery",
  "Gemini",
] as const;

export function LogoStrip() {
  return (
    <div className="flex flex-wrap items-baseline justify-center gap-x-6 gap-y-2 text-neutral-500 dark:text-neutral-400">
      <span className="text-xs font-medium text-neutral-400 dark:text-neutral-500">
        Built with
      </span>
      {STACK.map((name) => (
        <span
          key={name}
          className="text-[13.5px] font-medium tracking-[-0.015em] text-neutral-600 dark:text-neutral-300"
        >
          {name}
        </span>
      ))}
    </div>
  );
}
