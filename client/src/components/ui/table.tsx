import type { HTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Table({
  className,
  ...props
}: HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="scroll-soft overflow-x-auto">
      <table
        className={cn("w-full min-w-[34rem] text-left text-sm", className)}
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
      "px-5 py-3 text-xs font-medium tracking-wide text-faint uppercase",
      className,
    )}
    {...props}
  />
);
export const Td = ({
  className,
  ...props
}: TdHTMLAttributes<HTMLTableCellElement>) => (
  <td className={cn("px-5 py-3.5 align-middle", className)} {...props} />
);
