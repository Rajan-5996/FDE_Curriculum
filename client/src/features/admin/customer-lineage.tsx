import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StoreIcon, TicketIcon } from "@/components/ui/icons";
import {
  Node,
  NodeLink,
  OrderNode,
  TotalsStrip,
  vendorHref,
} from "@/features/admin/lineage";
import { Priority, TICKET_TYPE } from "@/features/customer/status";
import { formatDate, formatInr } from "@/lib/format";
import type { CustomerLineage } from "@/lib/types";

/** One customer and everything that hangs off them: orders, each order's product, vendor and refund, and tickets. */
export function CustomerLineageView({ data }: { data: CustomerLineage }) {
  const { customer: c, totals, orders, tickets, vendors, addresses } = data;
  const refunded = orders.filter((o) => o.refund);
  const top = vendors[0]?.orders ?? 1;

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={c.name} className="size-14 text-lg" />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold tracking-tight">{c.name}</h2>
            <p className="text-sm text-subtle">
              <span className="font-mono">{c.customer_id}</span> · {c.email} ·{" "}
              {c.city} · {c.preferred_language}
            </p>
          </div>
          <Badge tone={tickets.length ? "warning" : "neutral"}>
            {tickets.length} tickets
          </Badge>
        </div>
      </Card>

      <TotalsStrip totals={totals} />

      <div className="grid items-start gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <div>
              <CardTitle>Lineage</CardTitle>
              <p className="mt-0.5 text-xs text-faint">
                Customer → orders → vendor and refund. Open an order to see its
                links.
              </p>
            </div>
            <span className="text-xs text-subtle">
              {refunded.length} of {orders.length} orders have a refund
            </span>
          </CardHeader>
          <div className="p-4">
            <ul className="lineage">
              <Node
                kind="customer"
                open
                lead={<Avatar name={c.name} className="size-8 text-xs" />}
                title={c.name}
                meta={`${c.customer_id} · ${formatInr(totals.spent_inr)} spent`}
              >
                <ul>
                  {orders.length === 0 ? (
                    <li className="py-3 text-sm text-subtle">No orders yet.</li>
                  ) : (
                    orders.map((o) => (
                      <OrderNode key={o.order_id} order={o} from="customer" />
                    ))
                  )}
                </ul>
              </Node>
            </ul>
          </div>
        </Card>

        <div className="space-y-5 lg:col-span-4">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Vendors</CardTitle>
                <p className="mt-0.5 text-xs text-faint">
                  Who this customer buys from
                </p>
              </div>
            </CardHeader>
            {vendors.length === 0 ? (
              <EmptyState icon={<StoreIcon />} title="No vendors yet" />
            ) : (
              <ul className="divide-y divide-line">
                {vendors.map((v) => (
                  <li key={v.vendor_id} className="space-y-1.5 px-5 py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <NodeLink href={vendorHref(v.vendor_id)}>
                        <span className="text-sm font-medium">{v.name}</span>
                      </NodeLink>
                      <span className="text-sm tabular-nums">
                        {formatInr(v.spent_inr)}
                      </span>
                    </div>
                    <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full bg-success"
                        style={{ width: `${(v.orders / top) * 100}%` }}
                      />
                    </span>
                    <p className="text-xs text-faint">
                      {v.orders} orders · {v.refunds} refunds
                      {v.refund_inr > 0 && ` (${formatInr(v.refund_inr)})`}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tickets</CardTitle>
            </CardHeader>
            {tickets.length === 0 ? (
              <EmptyState icon={<TicketIcon />} title="No tickets" />
            ) : (
              <ul className="divide-y divide-line">
                {tickets.map((t) => (
                  <li key={t.id} className="space-y-1 px-5 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium">
                        {TICKET_TYPE[t.type] ?? t.type}
                      </span>
                      <Priority priority={t.priority} />
                    </div>
                    <p className="text-sm text-pretty text-subtle">
                      {t.summary}
                    </p>
                    <p className="text-xs text-faint">
                      {formatDate(t.created)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {addresses.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Addresses</CardTitle>
              </CardHeader>
              <ul className="divide-y divide-line">
                {addresses.map((a) => (
                  <li key={a.address_id} className="px-5 py-3 text-sm">
                    <p className="font-medium">
                      {a.label}
                      {a.is_default && (
                        <Badge tone="accent" className="ml-2">
                          Default
                        </Badge>
                      )}
                    </p>
                    <p className="text-subtle">
                      {a.recipient}, {a.line1}
                      {a.line2 ? `, ${a.line2}` : ""}, {a.city}, {a.state}{" "}
                      {a.postal_code}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
