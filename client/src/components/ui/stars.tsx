import { cn } from "@/lib/cn";

const STAR =
  "M12 3.2l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7L12 3.2Z";

function Row({ filled }: { filled: boolean }) {
  return (
    <span className="flex w-max">
      {Array.from({ length: 5 }, (_, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          width="1em"
          height="1em"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            d={STAR}
            fill={filled ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth={filled ? 0 : 1.4}
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </span>
  );
}

/** Five stars filled to `value` (0 to 5, fractions allowed). The rating is also written out for screen readers. */
export function Stars({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(5, value)) * 20;
  return (
    <span
      role="img"
      aria-label={`${value.toFixed(1)} out of 5 stars`}
      className={cn(
        "relative inline-flex text-sm leading-none text-faint",
        className,
      )}
    >
      <Row filled={false} />
      <span
        className="absolute inset-y-0 left-0 overflow-hidden text-warning"
        style={{ width: `${pct}%` }}
      >
        <Row filled />
      </span>
    </span>
  );
}
