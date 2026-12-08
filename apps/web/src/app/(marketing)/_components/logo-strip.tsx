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
    <div className="flex flex-wrap items-baseline justify-center gap-x-6 gap-y-2 text-zinc-500 dark:text-zinc-400">
      <span className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
        Built with
      </span>
      {STACK.map((name) => (
        <span
          key={name}
          className="text-sm font-semibold tracking-tight text-zinc-600 dark:text-zinc-300"
        >
          {name}
        </span>
      ))}
    </div>
  );
}
