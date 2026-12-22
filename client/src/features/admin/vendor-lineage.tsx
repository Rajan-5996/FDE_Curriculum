import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { UsersIcon } from "@/components/ui/icons";
import { ProductThumb } from "@/components/ui/product-thumb";
import { Stars } from "@/components/ui/stars";
import {
  customerHref,
  Node,
  NodeLink,
  OrderNode,
  RefundRateBadge,
  StoreCard,
  TotalsStrip,
} from "@/features/admin/lineage";
import { formatInr } from "@/lib/format";
import type { VendorLineage } from "@/lib/types";

/** One vendor and everything that hangs off it: products, the orders for each, the customers, and their refunds. */
export function VendorLineageView({ data }: { data: VendorLineage }) {
  const { vendor: v, products, customers, orders } = data;
  const topCustomer = customers[0]?.spent_inr || 1;

  return (
    <div className="space-y-5">
      <StoreCard vendor={v} />

      <TotalsStrip
        totals={v.totals}
        extra={[
          { label: "Products", value: v.products },
          { label: "Customers", value: v.customers },
        ]}
      />

      <div className="grid items-start gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <div>
              <CardTitle>Lineage</CardTitle>
              <p className="mt-0.5 text-xs text-faint">
                Vendor → products → orders → customer and refund. Open a product
                to see who bought it.
              </p>
            </div>
          </CardHeader>
          <div className="p-4">
            <ul className="lineage">
              <Node
                kind="vendor"
                open
                title={v.name}
                meta={`${v.city}, ${v.state} · ${v.specialty}`}
              >
                <ul>
                  {products.map((p) => {
                    const mine = orders.filter((o) => o.item === p.item);
                    return (
                      <Node
                        key={p.item}
                        kind="product"
                        lead={<ProductThumb src={p.image_url} name={p.item} />}
                        title={p.item}
                        meta={`${p.category} · ${p.orders} orders · ${p.refunds} refunds${p.refund_inr ? ` (${formatInr(p.refund_inr)})` : ""}`}
                        trail={
                          p.rating_avg !== null && (
                            <span className="hidden items-center gap-1.5 text-xs text-subtle sm:flex">
                              <Stars value={p.rating_avg} />{" "}
                              {p.rating_avg.toFixed(1)} ({p.review_count})
                            </span>
                          )
                        }
                      >
                        {mine.length > 0 && (
                          <ul>
                            {mine.map((o) => (
                              <OrderNode
                                key={o.order_id}
                                order={o}
                                from="vendor"
                              />
                            ))}
                          </ul>
                        )}
                      </Node>
                    );
                  })}
                </ul>
              </Node>
            </ul>
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <div>
              <CardTitle>Customers</CardTitle>
              <p className="mt-0.5 text-xs text-faint">
                {customers.length} who bought from this vendor, by spend
              </p>
            </div>
          </CardHeader>
          {customers.length === 0 ? (
            <EmptyState icon={<UsersIcon />} title="No customers yet" />
          ) : (
            <ul className="scroll-soft max-h-[40rem] divide-y divide-line overflow-y-auto">
              {customers.map((c) => (
                <li
                  key={c.customer_id}
                  className="flex items-center gap-3 px-5 py-3"
                >
                  <Avatar name={c.name} className="size-8 text-xs" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <NodeLink href={customerHref(c.customer_id)}>
                        <span className="truncate text-sm font-medium">
                          {c.name}
                        </span>
                      </NodeLink>
                      <span className="shrink-0 text-sm tabular-nums">
                        {formatInr(c.spent_inr)}
                      </span>
                    </div>
                    <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full bg-success"
                        style={{
                          width: `${Math.max((c.spent_inr / topCustomer) * 100, 2)}%`,
                        }}
                      />
                    </span>
                    <p className="text-xs text-faint">
                      {c.customer_id} · {c.orders} orders ·{" "}
                      {c.refunds > 0 ? (
                        <Badge tone="warning">{c.refunds} refunds</Badge>
                      ) : (
                        "no refunds"
                      )}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="border-t border-line px-5 py-3 text-xs text-subtle">
            Refund rate <RefundRateBadge rate={v.totals.refund_rate} />
          </p>
        </Card>
      </div>
    </div>
  );
}
