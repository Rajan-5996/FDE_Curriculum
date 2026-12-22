import { cn } from "@/lib/cn";

export function Avatar({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const initials =
    name
      .replace(/[^A-Za-z0-9]/g, "")
      .slice(0, 2)
      .toUpperCase() || "?";
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent/14 text-[0.8125rem] font-semibold text-accent-strong ring-1 ring-accent/20",
        className,
      )}
    >
      {initials}
    </span>
  );
}
