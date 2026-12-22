import {
  RefundsByCategory,
  RefundTrend,
  TicketBreakdown,
  TopCustomers,
  TopRefundedProducts,
  VendorRefunds,
} from "@/features/admin/admin-charts";
import { RefundDonut } from "@/features/customer/charts";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { AutoRefresh } from "@/features/admin/auto-refresh";
import { adminActivityLabel } from "@/features/customer/activity";
import { CountUp } from "@/features/customer/count-up";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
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
  const { stats, activity, refunds, tickets, customers, products } = overview;

  return (
    <Page>
      <PageHeader
        title="Overview"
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

      <Card className="reveal" style={at(5)}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-9 items-center justify-center rounded-md bg-accent/12 text-lg text-accent-strong">
              <InboxIcon />
            </span>
            <p className="text-sm">
              {queue.length === 0 ? (
                "No refund requests are waiting for you."
              ) : (
                <>
                  <b className="font-semibold">{queue.length}</b> refund{" "}
                  {queue.length === 1 ? "request is" : "requests are"} waiting
                  for your decision.
                </>
              )}
            </p>
          </div>
          <Link
            href="/admin/approvals"
            className={buttonClass(queue.length ? "primary" : "secondary")}
          >
            {queue.length ? "Review requests" : "Open approvals"}
          </Link>
        </div>
      </Card>

      <div className="grid items-stretch gap-6 lg:grid-cols-12">
        <div className="reveal lg:col-span-8 [&>*]:h-full" style={at(5)}>
          <RefundTrend refunds={refunds} />
        </div>
        <div className="reveal lg:col-span-4 [&>*]:h-full" style={at(6)}>
          <RefundDonut
            refunds={refunds}
            subtitle="Every refund request across all customers"
          />
        </div>
      </div>

      <div className="grid items-stretch gap-6 lg:grid-cols-3">
        <div className="reveal [&>*]:h-full" style={at(7)}>
          <TopRefundedProducts refunds={refunds} products={products} />
        </div>
        <div className="reveal [&>*]:h-full" style={at(8)}>
          <VendorRefunds refunds={refunds} products={products} />
        </div>
        <div className="reveal [&>*]:h-full" style={at(9)}>
          <TopCustomers customers={customers} />
        </div>
      </div>

      <div className="grid items-stretch gap-6 lg:grid-cols-3">
        <div className="reveal [&>*]:h-full" style={at(10)}>
          <RefundsByCategory refunds={refunds} />
        </div>
        <div className="reveal [&>*]:h-full" style={at(11)}>
          <TicketBreakdown tickets={tickets} />
        </div>
        <Card className="reveal" style={at(12)}>
          <CardHeader>
            <CardTitle>Customer activity</CardTitle>
          </CardHeader>
          {activity.length === 0 ? (
            <EmptyState icon={<ChatIcon />} title="Nothing yet" />
          ) : (
            <ul className="scroll-soft max-h-[26rem] divide-y divide-line overflow-y-auto">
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
