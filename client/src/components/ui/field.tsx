import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  /** shown inside the field on the right, for example a show-password button */
  trailing?: ReactNode;
  hint?: string;
};

export function Field({
  label,
  trailing,
  hint,
  id,
  className,
  ...props
}: FieldProps) {
  const fieldId = id ?? props.name;
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={fieldId}
        className="block text-[0.8125rem] font-medium text-fg"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={fieldId}
          className={cn(
            "h-10 w-full rounded-md border border-line-strong bg-surface px-4 text-[0.9375rem] text-fg outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-faint",
            "hover:border-faint focus:border-accent focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_18%,transparent)]",
            "disabled:opacity-60",
            trailing ? "pr-12" : undefined,
            className,
          )}
          {...props}
        />
        {trailing && (
          <div className="absolute inset-y-0 right-1.5 flex items-center">
            {trailing}
          </div>
        )}
      </div>
      {hint && <p className="text-xs text-subtle">{hint}</p>}
    </div>
  );
}
