import { cn } from "@/lib/cn";
import { SparkIcon } from "@/components/ui/icons";

export function Brand({
  className,
  showText = true,
}: {
  className?: string;
  showText?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="inline-flex size-9 items-center justify-center rounded-xl bg-accent text-lg text-accent-fg shadow-sm">
        <SparkIcon />
      </span>
      {showText && (
        <span className="text-[15px] font-semibold tracking-tight">
          Refund Desk
        </span>
      )}
    </span>
  );
}
