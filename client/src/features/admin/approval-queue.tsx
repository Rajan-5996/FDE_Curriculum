import { ApprovalCard } from "@/features/admin/approval-card";
import { AutoRefresh } from "@/features/admin/auto-refresh";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { CheckIcon } from "@/components/ui/icons";
import { Page, PageHeader } from "@/components/layout/page";
import { getPending } from "@/lib/data";
import { at } from "@/lib/motion";

/** Everything waiting for an admin's decision, oldest request first. Nothing is paid out until it is approved here. */
export async function ApprovalQueue() {
  const queue = (await getPending()).filter((item) => item.can_decide);

  return (
    <Page>
      <PageHeader
        title="Approvals"
        subtitle={
          queue.length === 0
            ? "Nothing is waiting for you."
            : `${queue.length} refund ${queue.length === 1 ? "request is" : "requests are"} waiting for your decision. Nothing is paid out until you approve it.`
        }
        action={<AutoRefresh />}
      />

      <section aria-label="Approval queue" className="space-y-4">
        {queue.length === 0 ? (
          <Card className="reveal" style={at(1)}>
            <EmptyState icon={<CheckIcon />} title="You're all caught up">
              New refund requests appear here as soon as a customer asks for
              one. This page checks again every 30 seconds.
            </EmptyState>
          </Card>
        ) : (
          queue.map((item, i) => (
            <div
              key={`${item.customer_id}:${item.thread_id}`}
              className="reveal"
              style={at(i + 1)}
            >
              <ApprovalCard
                customerId={item.customer_id}
                threadId={item.thread_id}
                waiting={item.waiting}
                actions={item.pending}
              />
            </div>
          ))
        )}
      </section>
    </Page>
  );
}
