import type { ReactNode } from "react";

/** Label / value rows, the way cloud consoles show a resource's properties. */
export function DetailList({
  title,
  items,
}: {
  title?: string;
  items: [label: string, value: ReactNode][];
}) {
  return (
    <section className="space-y-2">
      {title && (
        <h3 className="text-xs font-medium tracking-wide text-faint uppercase">
          {title}
        </h3>
      )}
      <dl className="divide-y divide-line rounded-lg border border-line">
        {items.map(([label, value]) => (
          <div
            key={label}
            className="grid grid-cols-[8.5rem_1fr] gap-3 px-3.5 py-2.5 text-sm"
          >
            <dt className="text-subtle">{label}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
