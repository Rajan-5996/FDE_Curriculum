import type { HTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Table({
  className,
  ...props
}: HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="scroll-soft overflow-x-auto">
      <table
        className={cn(
          "w-full min-w-[34rem] text-left text-[length:var(--row-text)]",
          className,
        )}
        {...props}
      />
    </div>
  );
}
export const Th = ({
  className,
  ...props
}: ThHTMLAttributes<HTMLTableCellElement>) => (
  <th
    scope="col"
    className={cn(
      "bg-muted/60 px-4 py-2.5 text-xs font-medium whitespace-nowrap text-subtle",
      className,
    )}
    {...props}
  />
);
export const Td = ({
  className,
  ...props
}: TdHTMLAttributes<HTMLTableCellElement>) => (
  <td
    className={cn("px-4 py-[var(--row-y)] align-middle", className)}
    {...props}
  />
);
