import { cn } from "@/lib/cn";
import { SparkIcon } from "@/components/ui/icons";

export function Brand({
  className,
  showText = true,
  onDark = false,
}: {
  className?: string;
  showText?: boolean;
  /** white logo and text, for the gradient sidebar */
  onDark?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2.5",
        onDark && "text-white",
        className,
      )}
    >
      <span
        className={cn(
          "inline-flex size-7 items-center justify-center rounded-md text-base shadow-sm",
          onDark
            ? "bg-white/18 text-white ring-1 ring-white/30 backdrop-blur-sm"
            : "bg-accent text-accent-fg",
        )}
      >
        <SparkIcon />
      </span>
      {showText && (
        <span className="text-[0.9375rem] font-semibold tracking-tight">
          Refund Desk
        </span>
      )}
    </span>
  );
}
