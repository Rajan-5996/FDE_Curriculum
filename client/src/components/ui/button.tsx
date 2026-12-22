import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { Spinner } from "@/components/ui/spinner";

const VARIANTS = {
  primary:
    "bg-accent text-accent-fg shadow-sm hover:bg-accent-strong active:translate-y-px disabled:hover:bg-accent",
  secondary: "border border-line-strong bg-surface text-fg hover:bg-muted",
  ghost: "text-subtle hover:bg-muted hover:text-fg",
  success: "bg-success/15 text-success hover:bg-success/25",
  danger: "bg-danger/10 text-danger hover:bg-danger/20",
} as const;

const SIZES = {
  sm: "h-8 gap-1.5 rounded-md px-3 text-[0.8125rem]",
  md: "h-9 gap-2 rounded-md px-4 text-sm",
  lg: "h-11 gap-2 rounded-md px-5 text-[0.9375rem]",
  icon: "size-9 rounded-md",
} as const;

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  loading?: boolean;
};

/** The classes of a button, for a <Link> that should look like one. */
export function buttonClass(
  variant: keyof typeof VARIANTS = "secondary",
  size: keyof typeof SIZES = "sm",
) {
  return `inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition-colors ${VARIANTS[variant]} ${SIZES[size]}`;
}

export function Button({
  variant = "primary",
  size = "md",
  loading,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition-[background-color,transform,opacity] duration-150 disabled:cursor-not-allowed disabled:opacity-55",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}
