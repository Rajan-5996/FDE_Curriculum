"use client";

import { cn } from "@/lib/cn";

type Option<T extends string> = { value: T; label: string; count?: number };

/** Equal-width segmented control. The white pill slides under the active option instead of jumping. */
export function FilterTabs<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  return (
    <div
      role="tablist"
      aria-label={label}
      className="relative inline-grid rounded-xl bg-muted p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 rounded-lg bg-surface shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.2,0.7,0.2,1)]"
        style={{
          width: `calc((100% - 0.5rem) / ${options.length})`,
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "relative z-10 flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[0.8125rem] font-medium whitespace-nowrap transition-colors",
            o.value === value ? "text-fg" : "text-subtle hover:text-fg",
          )}
        >
          {o.label}
          {o.count !== undefined && (
            <span className="text-xs text-faint tabular-nums">{o.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
