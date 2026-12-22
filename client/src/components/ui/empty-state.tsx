import type { ReactNode } from "react";

export function EmptyState({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-muted text-xl text-subtle">
        {icon}
      </span>
      <div className="space-y-1">
        <p className="text-[0.9375rem] font-medium text-fg">{title}</p>
        {children && (
          <p className="mx-auto max-w-sm text-sm text-pretty text-subtle">
            {children}
          </p>
        )}
      </div>
    </div>
  );
}
