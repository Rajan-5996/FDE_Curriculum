import { ApprovalCard } from "@/features/admin/approval-card";
import { AutoRefresh } from "@/features/admin/auto-refresh";
import { adminActivityLabel } from "@/features/customer/activity";
import { CountUp } from "@/features/customer/count-up";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  CheckIcon,
  ChatIcon,
  ClockIcon,
  InboxIcon,
  ReceiptIcon,
  TicketIcon,
  UsersIcon,
} from "@/components/ui/icons";
import { Page, PageHeader } from "@/components/layout/page";
import { Stat } from "@/components/ui/stat";
import { getAdminOverview, getPending } from "@/lib/data";
import { at } from "@/lib/motion";
import type { SessionUser } from "@/lib/types";

/** What an admin sees first: the queue waiting for a decision, the platform's numbers, and recent activity. */
export async function AdminDashboard({ user }: { user: SessionUser }) {
  const [pending, overview] = await Promise.all([
    getPending(),
    getAdminOverview(),
  ]);
  const queue = pending.filter((item) => item.can_decide);
  const { stats, activity } = overview;

  return (
    <Page>
      <PageHeader
        title="Approvals"
        subtitle={`Signed in as ${user.username}. Nothing is paid out until you approve it.`}
        action={<AutoRefresh />}
      />

      <section
        aria-label="Summary"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <Stat
          index={0}
          icon={<InboxIcon />}
          label="Waiting for you"
          value={<CountUp value={queue.length} />}
          hint="Live approval queue"
        />
        <Stat
          index={1}
          icon={<ClockIcon />}
          label="Processing"
          value={<CountUp value={stats.processing_refunds} />}
          hint="Approved, being paid out"
        />
        <Stat
          index={2}
          icon={<ReceiptIcon />}
          label="Refunded"
          value={<CountUp value={stats.refunded_inr} kind="inr" />}
          hint={`${stats.refunds} requests in total`}
        />
        <Stat
          index={3}
          icon={<TicketIcon />}
          label="Tickets"
          value={<CountUp value={stats.tickets} />}
          hint={`${stats.high_priority_tickets} high priority`}
        />
        <Stat
          index={4}
          icon={<UsersIcon />}
          label="Customers"
          value={<CountUp value={stats.customers} />}
          hint={`${stats.orders} orders`}
        />
      </section>

      <div className="grid items-stretch gap-6 lg:grid-cols-12">
        <section
          aria-label="Approval queue"
          className="space-y-4 lg:col-span-8"
        >
          {queue.length === 0 ? (
            <Card className="reveal" style={at(5)}>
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
                style={at(i + 5)}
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

        <Card className="reveal lg:col-span-4" style={at(6)}>
          <CardHeader>
            <CardTitle>Customer activity</CardTitle>
          </CardHeader>
          {activity.length === 0 ? (
            <EmptyState icon={<ChatIcon />} title="Nothing yet" />
          ) : (
            <ul className="scroll-soft max-h-[32rem] divide-y divide-line overflow-y-auto">
              {activity.slice(0, 12).map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                  <span
                    className={`size-2 shrink-0 rounded-full ${a.success === false ? "bg-danger" : "bg-success"}`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">
                      {adminActivityLabel(a.tool)}
                    </span>
                    <span className="block font-mono text-xs text-faint">
                      {a.customer_id ?? "—"}
                    </span>
                  </span>
                  <span className="text-xs text-faint">{a.ago}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </Page>
  );
}
