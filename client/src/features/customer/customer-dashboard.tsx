import Link from "next/link";
import { activityLabel } from "@/features/customer/activity";
import { CountUp } from "@/features/customer/count-up";
import { OrderStatus, RefundStatus } from "@/features/customer/status";
import { RefundDonut, SpendChart } from "@/features/customer/charts";
import { RequestsCard } from "@/features/customer/requests-card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { ProductThumb } from "@/components/ui/product-thumb";
import { EmptyState } from "@/components/ui/empty-state";
import {
  BoxIcon,
  ChatIcon,
  ClockIcon,
  ReceiptIcon,
  TicketIcon,
} from "@/components/ui/icons";
import { Page, PageHeader } from "@/components/layout/page";
import { Stat } from "@/components/ui/stat";
import { getOverview, getPending } from "@/lib/data";
import { formatDate, formatInr } from "@/lib/format";
import { at } from "@/lib/motion";
import type { SessionUser } from "@/lib/types";

const OPEN_REFUND = new Set(["Pending approval", "Processing"]);

/** The customer's home: everything the database holds about them, at a glance. */
export async function CustomerDashboard({ user }: { user: SessionUser }) {
  const [data, pending] = await Promise.all([getOverview(), getPending()]);
  const { profile, orders, refunds, tickets, policies, activity } = data;

  const live = orders.filter((o) => o.status !== "Cancelled");
  const spent = live.reduce((sum, o) => sum + o.amount_inr, 0);
  const refunded = refunds
    .filter((r) => r.status === "Completed")
    .reduce((sum, r) => sum + r.amount_inr, 0);
  const openRefunds = refunds.filter((r) => OPEN_REFUND.has(r.status)).length;
  const delivered = orders.filter((o) => o.status === "Delivered").length;

  const byCategory = Object.entries(
    live.reduce<Record<string, number>>((acc, o) => {
      acc[o.category] = (acc[o.category] ?? 0) + o.amount_inr;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const top = byCategory[0]?.[1] ?? 1;

  return (
    <Page>
      <PageHeader
        title={`Hello, ${profile.name.split(" ")[0]}`}
        subtitle={`Customer ${profile.customer_id} · everything we hold about your account`}
        action={
          <Link
            href="/chat"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-medium text-accent-fg shadow-sm transition-colors hover:bg-accent-strong"
          >
            <ChatIcon className="text-base" /> Ask the assistant
          </Link>
        }
      />

      <section
        aria-label="Summary"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <Stat
          index={0}
          label="Orders"
          icon={<BoxIcon />}
          value={<CountUp value={orders.length} />}
          hint={`${delivered} delivered`}
        />
        <Stat
          index={1}
          label="Total spent"
          icon={<ReceiptIcon />}
          value={<CountUp value={spent} kind="inr" />}
          hint="Excluding cancelled"
        />
        <Stat
          index={2}
          label="Refunded"
          icon={<ReceiptIcon />}
          value={<CountUp value={refunded} kind="inr" />}
          hint={`${refunds.length} refund${refunds.length === 1 ? "" : "s"} in total`}
        />
        <Stat
          index={3}
          label="Open refunds"
          icon={<ClockIcon />}
          value={<CountUp value={openRefunds} />}
          hint="Waiting or processing"
        />
        <Stat
          index={4}
          label="Tickets"
          icon={<TicketIcon />}
          value={<CountUp value={tickets.length} />}
          hint="Raised with our team"
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="reveal lg:col-span-8" style={at(5)}>
          <SpendChart orders={orders} refunds={refunds} />
        </div>
        <div className="reveal lg:col-span-4" style={at(6)}>
          <RefundDonut refunds={refunds} />
        </div>
      </div>

      <div className="grid items-stretch gap-6 lg:grid-cols-12">
        <Card className="reveal lg:col-span-8" style={at(5)}>
          <CardHeader>
            <CardTitle>Spend by category</CardTitle>
            <span className="text-xs text-faint">{formatInr(spent)} total</span>
          </CardHeader>
          <CardBody className="space-y-4">
            {byCategory.length === 0 ? (
              <p className="text-sm text-subtle">No orders yet.</p>
            ) : (
              byCategory.map(([category, amount], i) => (
                <div key={category} className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span>{category}</span>
                    <span className="tabular-nums text-subtle">
                      {formatInr(amount)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="grow-x h-full rounded-full bg-accent"
                      style={{ ...at(i), width: `${(amount / top) * 100}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardBody>
        </Card>

        <Card className="reveal lg:col-span-4" style={at(6)}>
          <CardBody className="space-y-5">
            <div className="flex items-center gap-3">
              <Avatar name={profile.name} />
              <div className="min-w-0 leading-tight">
                <p className="truncate font-medium">{profile.name}</p>
                <p className="text-xs text-faint">@{user.username}</p>
              </div>
            </div>
            <dl className="space-y-3 text-sm">
              {[
                ["Email", profile.email],
                ["City", profile.city],
                ["Language", profile.preferred_language],
                ["Customer ID", profile.customer_id],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-subtle">{k}</dt>
                  <dd className="truncate text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </CardBody>
        </Card>
      </div>

      <div className="grid items-stretch gap-6 lg:grid-cols-2">
        <Card className="reveal" style={at(7)}>
          <CardHeader>
            <CardTitle>Recent orders</CardTitle>
            <Link
              href="/orders"
              className="text-[0.8125rem] text-accent-strong hover:underline"
            >
              View all
            </Link>
          </CardHeader>
          <ul className="divide-y divide-line">
            {orders.slice(0, 4).map((o) => (
              <li
                key={o.order_id}
                className="flex items-center gap-3 px-5 py-3.5"
              >
                <ProductThumb src={o.image_url} name={o.item} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{o.item}</p>
                  <p className="text-xs text-faint">
                    #{o.order_id} · {formatInr(o.amount_inr)}
                  </p>
                </div>
                <OrderStatus status={o.status} />
              </li>
            ))}
          </ul>
        </Card>

        <Card className="reveal" style={at(8)}>
          <CardHeader>
            <CardTitle>Recent refunds</CardTitle>
            <Link
              href="/refunds"
              className="text-[0.8125rem] text-accent-strong hover:underline"
            >
              View all
            </Link>
          </CardHeader>
          {refunds.length === 0 ? (
            <EmptyState icon={<ReceiptIcon />} title="No refunds yet" />
          ) : (
            <ul className="divide-y divide-line">
              {refunds.slice(0, 4).map((r) => (
                <li
                  key={r.refund_id}
                  className="flex items-center gap-3 px-5 py-3.5"
                >
                  <ProductThumb src={r.image_url} name={r.item ?? "Product"} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {r.item ?? `Order #${r.order_id}`}
                    </p>
                    <p className="text-xs text-faint">
                      {formatInr(r.amount_inr)} · {formatDate(r.requested_on)}
                    </p>
                  </div>
                  <RefundStatus status={r.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid items-stretch gap-6 lg:grid-cols-3">
        <div className="reveal [&>*]:h-full" style={at(9)}>
          <RequestsCard items={pending} />
        </div>

        <Card className="reveal" style={at(10)}>
          <CardHeader>
            <CardTitle>Return policies</CardTitle>
          </CardHeader>
          <ul className="divide-y divide-line">
            {policies.map((p) => (
              <li
                key={p.category}
                className="flex items-center justify-between gap-3 px-5 py-3.5"
              >
                <div>
                  <p className="text-sm font-medium">{p.category}</p>
                  <p className="text-xs text-faint">{p.notes}</p>
                </div>
                <Badge tone={p.refundable ? "success" : "neutral"}>
                  {p.refundable ? `${p.window_days} days` : "No returns"}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="reveal" style={at(11)}>
          <CardHeader>
            <CardTitle>Assistant activity</CardTitle>
          </CardHeader>
          {activity.length === 0 ? (
            <EmptyState icon={<ChatIcon />} title="Nothing yet">
              Lookups the assistant makes for you appear here.
            </EmptyState>
          ) : (
            <ul className="scroll-soft max-h-80 divide-y divide-line overflow-y-auto">
              {activity.slice(0, 8).map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                  <span
                    className={`size-2 shrink-0 rounded-full ${a.success === false ? "bg-danger" : "bg-success"}`}
                  />
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {activityLabel(a.tool)}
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
