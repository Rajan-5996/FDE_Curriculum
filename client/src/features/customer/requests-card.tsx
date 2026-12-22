import { ActionSummary } from "@/features/approvals/action-summary";
import { DecisionButtons } from "@/features/approvals/decision-buttons";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { ClockIcon, InboxIcon } from "@/components/ui/icons";
import { EmptyState } from "@/components/ui/empty-state";
import type { PendingView } from "@/lib/data";

/** The customer's requests that are paused: tickets waiting for their confirmation, refunds waiting for an admin. */
export function RequestsCard({ items }: { items: PendingView[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your requests</CardTitle>
        {items.length > 0 && <Badge tone="accent">{items.length}</Badge>}
      </CardHeader>
      {items.length === 0 ? (
        <EmptyState icon={<InboxIcon />} title="Nothing waiting">
          When you ask for a refund or a ticket, it shows up here until
          it&apos;s decided.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((item) => (
            <li key={item.thread_id} className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-3">
                <Badge tone={item.can_decide ? "accent" : "warning"}>
                  <ClockIcon />{" "}
                  {item.can_decide ? "Needs you" : "With an admin"}
                </Badge>
                <span className="text-xs text-faint">{item.waiting}</span>
              </div>
              {item.pending.map((action, i) => (
                <ActionSummary key={i} action={action} />
              ))}
              {item.can_decide && (
                <DecisionButtons
                  threadId={item.thread_id}
                  approveLabel="Confirm"
                  rejectLabel="Cancel"
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
