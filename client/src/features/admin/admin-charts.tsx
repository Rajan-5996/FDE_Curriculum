import { Avatar } from "@/components/ui/avatar";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { BoxIcon, TicketIcon, UsersIcon } from "@/components/ui/icons";
import { ProductThumb } from "@/components/ui/product-thumb";
import { RatingInline } from "@/features/products/product-panel";
import { formatInr } from "@/lib/format";
import type {
  AdminCustomer,
  AdminRefund,
  AdminTicket,
  ProductInfo,
} from "@/lib/types";

const compact = new Intl.NumberFormat("en-IN", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const inrShort = (n: number) => `₹${compact.format(n)}`;

function niceMax(max: number): number {
  if (max <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * pow >= max) ?? 10;
  return step * pow;
}

/** The calendar months ending with this one, oldest first. */
function lastMonths(n = 6): { key: string; label: string }[] {
  const now = new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (n - 1 - i), 1),
    );
    return {
      key: d.toISOString().slice(0, 7),
      label: d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }),
    };
  });
}

/** A label, a bar as long as `value` is of `max`, and the figures: the row every ranked list here uses. */
function BarRow({
  lead,
  title,
  sub,
  value,
  max,
  figure,
  tone = "bg-accent",
}: {
  lead?: React.ReactNode;
  title: React.ReactNode;
  sub?: React.ReactNode;
  value: number;
  max: number;
  figure: React.ReactNode;
  tone?: string;
}) {
  return (
    <li className="flex items-center gap-3 px-5 py-3">
      {lead}
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="truncate text-sm font-medium">{title}</span>
          <span className="shrink-0 text-sm tabular-nums">{figure}</span>
        </div>
        <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
          <span
            className={`block h-full rounded-full ${tone}`}
            style={{ width: `${Math.max((value / max) * 100, 2)}%` }}
          />
        </span>
        {sub && <div className="text-xs text-faint">{sub}</div>}
      </div>
    </li>
  );
}

const sum = (xs: number[]) => xs.reduce((n, x) => n + x, 0);

/** Grouped bars: refunds requested each month next to what was actually paid out. */
export function RefundTrend({ refunds }: { refunds: AdminRefund[] }) {
  const months = lastMonths();
  const data = months.map((m) => {
    const inMonth = refunds.filter((r) => r.requested_on.startsWith(m.key));
    return {
      ...m,
      requested: sum(inMonth.map((r) => r.amount_inr)),
      paid: sum(
        inMonth
          .filter((r) => r.status === "Completed")
          .map((r) => r.amount_inr),
      ),
      count: inMonth.length,
    };
  });
  const top = niceMax(Math.max(...data.map((d) => d.requested)));
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((f) => f * top);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <div>
          <CardTitle>Refund volume by month</CardTitle>
          <p className="mt-0.5 text-xs text-faint">
            Amount requested and amount paid out, last 6 months
          </p>
        </div>
        <ul className="flex items-center gap-4 text-xs text-subtle">
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-accent" /> Requested
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-success" /> Paid out
          </li>
        </ul>
      </CardHeader>
      <div
        role="img"
        aria-label={`Refunds by month. ${data
          .map(
            (d) =>
              `${d.label}: ${d.count} requests, ${formatInr(d.requested)} requested, ${formatInr(d.paid)} paid`,
          )
          .join(". ")}`}
        className="flex min-h-64 flex-1 gap-3 p-5"
      >
        <div
          aria-hidden="true"
          className="flex w-10 shrink-0 flex-col justify-between pb-6 text-right text-[0.6875rem] text-faint tabular-nums"
        >
          {ticks.map((t) => (
            <span key={t} className="-my-1.5 leading-none">
              {inrShort(t)}
            </span>
          ))}
        </div>
        <div className="relative flex min-w-0 flex-1 flex-col">
          <div className="relative flex-1">
            <div
              className="absolute inset-0 flex flex-col justify-between"
              aria-hidden="true"
            >
              {ticks.map((t) => (
                <div key={t} className="border-t border-dashed border-line" />
              ))}
            </div>
            <div className="absolute inset-0 grid grid-cols-6 gap-2">
              {data.map((d) => (
                <div
                  key={d.key}
                  className="flex items-end justify-center gap-1"
                >
                  {[
                    { v: d.requested, cls: "bg-accent", name: "Requested" },
                    { v: d.paid, cls: "bg-success", name: "Paid out" },
                  ].map((b) => (
                    <div
                      key={b.name}
                      title={`${d.label} · ${b.name}: ${formatInr(b.v)} (${d.count} requests)`}
                      className={`grow-x w-full max-w-7 origin-bottom rounded-t-sm ${b.cls} transition-opacity hover:opacity-80`}
                      style={{
                        height: `${(b.v / top) * 100}%`,
                        minHeight: b.v > 0 ? 2 : 0,
                        animationName: "grow-y",
                      }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2 grid h-4 grid-cols-6 gap-2 text-center text-xs text-subtle">
            {data.map((d) => (
              <span key={d.key}>{d.label}</span>
            ))}
          </div>
        </div>
      </div>
      <p className="border-t border-line px-5 py-3 text-xs text-subtle">
        {sum(data.map((d) => d.count))} requests in the last 6 months
      </p>
    </Card>
  );
}

/** The products refunded most, with their picture, star rating and the money involved. */
export function TopRefundedProducts({
  refunds,
  products,
}: {
  refunds: AdminRefund[];
  products: ProductInfo[];
}) {
  const byItem = new Map(products.map((p) => [p.item, p]));
  const rows = [
    ...refunds
      .reduce((acc, r) => {
        const key = r.item ?? `Order #${r.order_id}`;
        const row = acc.get(key) ?? {
          item: key,
          image: r.image_url,
          count: 0,
          amount: 0,
        };
        row.count += 1;
        row.amount += r.amount_inr;
        acc.set(key, row);
        return acc;
      }, new Map<string, { item: string; image: string | null; count: number; amount: number }>())
      .values(),
  ]
    .sort((a, b) => b.count - a.count || b.amount - a.amount)
    .slice(0, 6);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <div>
          <CardTitle>Most refunded products</CardTitle>
          <p className="mt-0.5 text-xs text-faint">By number of requests</p>
        </div>
      </CardHeader>
      {rows.length === 0 ? (
        <EmptyState icon={<BoxIcon />} title="No refunds yet" />
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <BarRow
              key={r.item}
              lead={<ProductThumb src={r.image} name={r.item} />}
              title={r.item}
              sub={<RatingInline product={byItem.get(r.item)} />}
              value={r.count}
              max={rows[0].count}
              figure={
                <>
                  <b className="font-medium">{r.count}</b>
                  <span className="ml-2 text-xs text-faint">
                    {formatInr(r.amount)}
                  </span>
                </>
              }
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Which vendors' products come back most, and how customers rate them. */
export function VendorRefunds({
  refunds,
  products,
}: {
  refunds: AdminRefund[];
  products: ProductInfo[];
}) {
  const byItem = new Map(products.map((p) => [p.item, p]));
  const vendors = new Map<
    string,
    {
      name: string;
      place: string;
      count: number;
      amount: number;
      stars: number;
      reviews: number;
      seen: Set<string>;
    }
  >();
  for (const r of refunds) {
    const p = r.item ? byItem.get(r.item) : undefined;
    if (!p?.vendor) continue;
    const v = vendors.get(p.vendor.name) ?? {
      name: p.vendor.name,
      place: `${p.vendor.city}, ${p.vendor.state}`,
      count: 0,
      amount: 0,
      stars: 0,
      reviews: 0,
      seen: new Set<string>(),
    };
    v.count += 1;
    v.amount += r.amount_inr;
    if (!v.seen.has(p.item) && p.rating_avg !== null) {
      // each product's reviews count once towards its vendor's average
      v.seen.add(p.item);
      v.stars += p.rating_avg * p.review_count;
      v.reviews += p.review_count;
    }
    vendors.set(p.vendor.name, v);
  }
  const rows = [...vendors.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <div>
          <CardTitle>Refunds by vendor</CardTitle>
          <p className="mt-0.5 text-xs text-faint">
            With the average rating across their reviewed products
          </p>
        </div>
      </CardHeader>
      {rows.length === 0 ? (
        <EmptyState icon={<BoxIcon />} title="No vendor data yet" />
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((v) => (
            <BarRow
              key={v.name}
              tone="bg-warning"
              title={v.name}
              sub={
                <>
                  {v.place}
                  {v.reviews > 0 && (
                    <span className="ml-2">
                      ★ {(v.stars / v.reviews).toFixed(1)} avg
                    </span>
                  )}
                </>
              }
              value={v.count}
              max={rows[0].count}
              figure={
                <>
                  <b className="font-medium">{v.count}</b>
                  <span className="ml-2 text-xs text-faint">
                    {formatInr(v.amount)}
                  </span>
                </>
              }
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Who spends most, and how often they ask for money back. */
export function TopCustomers({ customers }: { customers: AdminCustomer[] }) {
  const rows = [...customers]
    .sort((a, b) => b.spent_inr - a.spent_inr)
    .slice(0, 6);
  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <div>
          <CardTitle>Top customers</CardTitle>
          <p className="mt-0.5 text-xs text-faint">
            By spend, cancelled orders excluded
          </p>
        </div>
      </CardHeader>
      {rows.length === 0 ? (
        <EmptyState icon={<UsersIcon />} title="No customers yet" />
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((c) => (
            <BarRow
              key={c.customer_id}
              lead={<Avatar name={c.name} />}
              title={c.name}
              sub={`${c.customer_id} · ${c.orders} orders · ${c.refunds} refunds`}
              value={c.spent_inr}
              max={rows[0].spent_inr || 1}
              figure={formatInr(c.spent_inr)}
              tone="bg-success"
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Refund money by product category. */
export function RefundsByCategory({ refunds }: { refunds: AdminRefund[] }) {
  const rows = [
    ...refunds
      .reduce((acc, r) => {
        const key = r.category ?? "Other";
        acc.set(key, (acc.get(key) ?? 0) + r.amount_inr);
        return acc;
      }, new Map<string, number>())
      .entries(),
  ].sort((a, b) => b[1] - a[1]);
  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <div>
          <CardTitle>Refunds by category</CardTitle>
          <p className="mt-0.5 text-xs text-faint">Amount requested</p>
        </div>
      </CardHeader>
      {rows.length === 0 ? (
        <EmptyState icon={<BoxIcon />} title="No refunds yet" />
      ) : (
        <ul className="divide-y divide-line">
          {rows.map(([category, amount]) => (
            <BarRow
              key={category}
              title={category}
              value={amount}
              max={rows[0][1]}
              figure={formatInr(amount)}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Open tickets split by priority and by kind. */
export function TicketBreakdown({ tickets }: { tickets: AdminTicket[] }) {
  const count = (pick: (t: AdminTicket) => string) =>
    [
      ...tickets
        .reduce(
          (acc, t) => acc.set(pick(t), (acc.get(pick(t)) ?? 0) + 1),
          new Map<string, number>(),
        )
        .entries(),
    ].sort((a, b) => b[1] - a[1]);
  const priority = count((t) => t.priority);
  const type = count((t) => t.type.replace(/_/g, " "));
  const max = Math.max(
    1,
    ...priority.map((p) => p[1]),
    ...type.map((p) => p[1]),
  );
  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <div>
          <CardTitle>Support tickets</CardTitle>
          <p className="mt-0.5 text-xs text-faint">{tickets.length} in total</p>
        </div>
      </CardHeader>
      {tickets.length === 0 ? (
        <EmptyState icon={<TicketIcon />} title="No tickets" />
      ) : (
        <>
          <p className="px-5 pt-3 text-xs font-medium tracking-wide text-faint uppercase">
            Priority
          </p>
          <ul>
            {priority.map(([name, n]) => (
              <BarRow
                key={name}
                title={<span className="capitalize">{name}</span>}
                value={n}
                max={max}
                figure={n}
                tone={name === "high" ? "bg-danger" : "bg-accent"}
              />
            ))}
          </ul>
          <p className="border-t border-line px-5 pt-3 text-xs font-medium tracking-wide text-faint uppercase">
            Kind
          </p>
          <ul>
            {type.map(([name, n]) => (
              <BarRow
                key={name}
                title={<span className="capitalize">{name}</span>}
                value={n}
                max={max}
                figure={n}
                tone="bg-warning"
              />
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
