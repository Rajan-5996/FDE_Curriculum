import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ChevronRightIcon, StoreIcon } from "@/components/ui/icons";
import { ProductThumb } from "@/components/ui/product-thumb";
import { Stars } from "@/components/ui/stars";
import { OrderStatus, RefundStatus } from "@/features/customer/status";
import { formatDate, formatInr } from "@/lib/format";
import type { AdminVendor, LineageOrder, Totals } from "@/lib/types";

/** The small coloured tag in front of a node says what kind of thing it is: customer, order, product, vendor, refund. */
const KIND = {
  customer: "bg-accent/14 text-accent-strong",
  order: "bg-muted text-subtle",
  product: "bg-warning/16 text-warning",
  vendor: "bg-success/14 text-success",
  refund: "bg-danger/12 text-danger",
  ticket: "bg-muted text-subtle",
} as const;
export type Kind = keyof typeof KIND;

export function KindTag({ kind }: { kind: Kind }) {
  return (
    <span
      className={`inline-flex w-[4.25rem] shrink-0 justify-center rounded px-1.5 py-1 text-[0.6875rem] leading-none font-medium tracking-wide uppercase ${KIND[kind]}`}
    >
      {kind}
    </span>
  );
}

/** One line of the tree. With `children` it opens and closes; without it is just a line. */
export function Node({
  kind,
  title,
  meta,
  lead,
  trail,
  open = false,
  children,
}: {
  kind: Kind;
  title: ReactNode;
  meta?: ReactNode;
  lead?: ReactNode;
  trail?: ReactNode;
  open?: boolean;
  children?: ReactNode;
}) {
  const row = (
    <div className="flex items-center gap-3 py-2.5">
      <KindTag kind={kind} />
      {lead}
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{title}</div>
        {meta && <div className="truncate text-xs text-faint">{meta}</div>}
      </div>
      {trail}
      {children && (
        <ChevronRightIcon className="chev shrink-0 text-faint transition-transform" />
      )}
    </div>
  );
  if (!children) return <li>{row}</li>;
  return (
    <li>
      <details open={open}>
        <summary className="rounded-md hover:bg-muted/50">{row}</summary>
        {children}
      </details>
    </li>
  );
}

export const customerHref = (id: string) => `/admin/customers/${id}`;
export const vendorHref = (id: number) => `/admin/vendors/${id}`;

export function NodeLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className="text-accent-strong hover:underline">
      {children}
    </Link>
  );
}

/**
 * An order and everything it connects to. `from` says which side the tree is read from, so the node that is
 * already the parent is not repeated: under a customer the order shows its vendor, under a vendor its customer.
 */
export function OrderNode({
  order: o,
  from,
}: {
  order: LineageOrder;
  from: "customer" | "vendor";
}) {
  return (
    <Node
      kind="order"
      open={!!o.refund}
      lead={<ProductThumb src={o.image_url} name={o.item} />}
      title={
        <>
          <span className="font-mono text-[0.8125rem]">#{o.order_id}</span>{" "}
          {o.item}
        </>
      }
      meta={
        from === "vendor" ? (
          <>
            {o.customer_name} · {formatInr(o.amount_inr)}
          </>
        ) : (
          <>
            {o.category} · {formatInr(o.amount_inr)}
            {o.delivered_date && ` · delivered ${formatDate(o.delivered_date)}`}
          </>
        )
      }
      trail={
        <span className="flex items-center gap-2">
          {o.refund && <RefundStatus status={o.refund.status} />}
          <OrderStatus status={o.status} />
        </span>
      }
    >
      <ul>
        {from === "customer" ? (
          o.vendor && (
            <Node
              kind="vendor"
              title={
                <NodeLink href={vendorHref(o.vendor.vendor_id)}>
                  {o.vendor.name}
                </NodeLink>
              }
              meta={`${o.vendor.city}, ${o.vendor.state}`}
              trail={
                o.rating_avg !== null && (
                  <span className="flex items-center gap-1.5 text-xs text-subtle">
                    <Stars value={o.rating_avg} /> {o.rating_avg.toFixed(1)} (
                    {o.review_count})
                  </span>
                )
              }
            />
          )
        ) : (
          <Node
            kind="customer"
            title={
              <NodeLink href={customerHref(o.customer_id)}>
                {o.customer_name}
              </NodeLink>
            }
            meta={o.customer_id}
          />
        )}
        {o.refund && (
          <Node
            kind="refund"
            title={
              <>
                <span className="font-mono text-[0.8125rem]">
                  {o.refund.refund_id}
                </span>{" "}
                {formatInr(o.refund.amount_inr)}
              </>
            }
            meta={`${formatDate(o.refund.requested_on)} · “${o.refund.reason}”${o.refund.decided_by ? ` · ${o.refund.decided_by}` : ""}`}
            trail={<RefundStatus status={o.refund.status} />}
          />
        )}
      </ul>
    </Node>
  );
}

/** The headline figures of a customer or a vendor. */
export function TotalsStrip({
  totals,
  extra,
}: {
  totals: Totals;
  extra?: { label: string; value: ReactNode }[];
}) {
  const items = [
    { label: "Orders", value: totals.orders },
    { label: "Spent", value: formatInr(totals.spent_inr) },
    { label: "Refund requests", value: totals.refunds },
    { label: "Paid out", value: formatInr(totals.refunded_inr) },
    { label: "Refund rate", value: `${Math.round(totals.refund_rate * 100)}%` },
    ...(extra ?? []),
  ];
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
      {items.map((i) => (
        <div key={i.label} className="bg-surface px-4 py-3">
          <dt className="text-xs text-subtle">{i.label}</dt>
          <dd className="mt-1 text-lg font-semibold tracking-tight tabular-nums">
            {i.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function RefundRateBadge({ rate }: { rate: number }) {
  const pct = Math.round(rate * 100);
  return (
    <Badge tone={pct >= 30 ? "danger" : pct >= 20 ? "warning" : "success"}>
      {pct}%
    </Badge>
  );
}

/** The vendor's identity card at the top of its page. */
export function StoreCard({ vendor: v }: { vendor: AdminVendor }) {
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-4">
        <span className="inline-flex size-14 items-center justify-center rounded-xl bg-success/14 text-2xl text-success">
          <StoreIcon />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold tracking-tight">{v.name}</h2>
          <p className="text-sm text-subtle">
            {v.specialty} · {v.city}, {v.state} · since {v.since_year}
          </p>
          <p className="text-sm text-faint">
            {v.email} · {v.phone}
          </p>
        </div>
        {v.rating_avg !== null && (
          <div className="text-right">
            <p className="text-2xl font-semibold tabular-nums">
              {v.rating_avg.toFixed(1)}
            </p>
            <Stars value={v.rating_avg} className="text-base" />
            <p className="text-xs text-faint">{v.review_count} reviews</p>
          </div>
        )}
      </div>
    </Card>
  );
}
