import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { at } from "@/lib/motion";

/** One headline number. `index` staggers its entrance in a row of stats. */
export function Stat({
  label,
  value,
  hint,
  icon,
  index = 0,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
  index?: number;
}) {
  return (
    <Card className="lift reveal p-5" style={at(index)}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-subtle">{label}</p>
        {icon && (
          <span className="inline-flex size-9 items-center justify-center rounded-xl bg-accent/12 text-lg text-accent-strong">
            {icon}
          </span>
        )}
      </div>
      <p className="mt-3 text-[1.65rem] leading-none font-semibold tracking-tight tabular-nums">
        {value}
      </p>
      {hint && <p className="mt-2 text-xs text-faint">{hint}</p>}
    </Card>
  );
}
