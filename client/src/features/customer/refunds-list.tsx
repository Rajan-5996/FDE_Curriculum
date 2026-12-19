import { RefundStatus } from "@/features/customer/status";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ReceiptIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { formatDate, formatInr } from "@/lib/format";
import { at } from "@/lib/motion";
import type { Refund } from "@/lib/types";

const STEPS = ["Requested", "Reviewed", "Paid out"] as const;

/** How far a refund has got: 0-based index of the last reached step, and whether it ended badly. */
function progress(status: string): { reached: number; failed: boolean } {
  if (status === "Completed") return { reached: 2, failed: false };
  if (status === "Rejected") return { reached: 1, failed: true };
  if (status === "Processing") return { reached: 1, failed: false };
  return { reached: 0, failed: false }; // Pending approval
}

function Timeline({ status }: { status: string }) {
  const { reached, failed } = progress(status);
  return (
    <ol className="flex items-center gap-2" aria-label={`Progress: ${status}`}>
      {STEPS.map((label, i) => {
        const done = i <= reached;
        const bad = failed && i === reached;
        return (
          <li
            key={label}
            className="flex flex-1 items-center gap-2 last:flex-none"
          >
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  "size-2.5 rounded-full transition-colors",
                  bad ? "bg-danger" : done ? "bg-accent" : "bg-line-strong",
                )}
              />
              <span
                className={cn(
                  "text-xs",
                  done ? "text-fg" : "text-faint",
                  bad && "text-danger",
                )}
              >
                {bad ? "Rejected" : label}
              </span>
            </span>
            {i < STEPS.length - 1 && (
              <span className="h-px flex-1 bg-line-strong">
                <span
                  className={cn(
                    "grow-x block h-full",
                    i < reached ? "bg-accent" : "bg-transparent",
                  )}
                />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function RefundsList({ refunds }: { refunds: Refund[] }) {
  if (refunds.length === 0)
    return (
      <Card className="reveal" style={at(1)}>
        <EmptyState icon={<ReceiptIcon />} title="No refunds yet">
          When you ask the assistant for a refund, you can follow it here.
        </EmptyState>
      </Card>
    );
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {refunds.map((r, i) => (
        <li key={r.refund_id} className="reveal" style={at(i + 1)}>
          <Card className="lift h-full space-y-5 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[15px] font-medium">
                  {r.item ?? `Order #${r.order_id}`}
                </p>
                <p className="text-xs text-faint">
                  {r.refund_id} · Order #{r.order_id}
                </p>
              </div>
              <RefundStatus status={r.status} />
            </div>
            <p className="text-2xl font-semibold tracking-tight tabular-nums">
              {formatInr(r.amount_inr)}
            </p>
            <Timeline status={r.status} />
            <dl className="grid grid-cols-2 gap-4 border-t border-line pt-4 text-sm">
              <div>
                <dt className="text-xs text-faint">Requested</dt>
                <dd className="mt-1">{formatDate(r.requested_on)}</dd>
              </div>
              <div>
                <dt className="text-xs text-faint">Decided by</dt>
                <dd className="mt-1">{r.decided_by ?? "Not decided yet"}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-faint">Reason</dt>
                <dd className="mt-1 text-pretty">{r.reason}</dd>
              </div>
            </dl>
          </Card>
        </li>
      ))}
    </ul>
  );
}
