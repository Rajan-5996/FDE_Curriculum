import type { ReactNode } from "react";
import { at } from "@/lib/motion";

/** Standard page frame: same width, padding and entrance everywhere. Wide, like a console, not a narrow article. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[96rem] space-y-5 px-4 py-5 sm:px-6">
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
    <div className="reveal" style={at(0)}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-balance sm:text-2xl">
            {title}
          </h1>
          {subtitle && <p className="text-sm text-subtle">{subtitle}</p>}
        </div>
        {action}
      </div>
    </div>
  );
}
