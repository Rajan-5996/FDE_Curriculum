import { describeAction, toolLabel } from "@/features/approvals/labels";
import type { PendingAction } from "@/lib/types";

/** What a paused call would do, as a small readable list. */
export function ActionSummary({ action }: { action: PendingAction }) {
  const rows = describeAction(action);
  return (
    <div className="space-y-2">
      <p className="text-[0.9375rem] font-semibold tracking-tight">
        {toolLabel(action.tool)}
      </p>
      {rows.length > 0 && (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-subtle">{label}</dt>
              <dd className="min-w-0 break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
