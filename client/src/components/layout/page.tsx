import type { ReactNode } from "react";
import { at } from "@/lib/motion";

/** Standard page frame for customer screens: same width, padding and entrance everywhere. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div
      className="reveal flex flex-wrap items-end justify-between gap-3"
      style={at(0)}
    >
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-[1.75rem]">
          {title}
        </h1>
        {subtitle && <p className="text-[15px] text-subtle">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
