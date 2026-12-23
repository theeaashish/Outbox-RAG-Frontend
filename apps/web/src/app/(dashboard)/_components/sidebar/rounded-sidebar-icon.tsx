/**
 * Rounded sidebar toggle icon matching product-design-rules 4.2a & avoid-21:
 * recognizable left-rail frame with softer corners than sharp stock icons.
 */
export function RoundedSidebarIcon({
  className,
  side = "left",
}: {
  className?: string;
  side?: "left" | "right";
}) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="2.5"
        y="3.5"
        width="15"
        height="13"
        rx="3.75"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d={side === "left" ? "M7.75 3.75V16.25" : "M12.25 3.75V16.25"}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
