import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ReceiptIcon } from "@/components/ui/icons";
import { formatInr } from "@/lib/format";
import type { Order, Refund } from "@/lib/types";

const compact = new Intl.NumberFormat("en-IN", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const inrShort = (n: number) => `₹${compact.format(n)}`;

/** A round axis maximum above `max`: 1, 2, 2.5 or 5 times a power of ten. */
function niceMax(max: number): number {
  if (max <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * pow >= max) ?? 10;
  return step * pow;
}

const monthKey = (iso: string) => iso.slice(0, 7); // "2026-12"

/** The six calendar months ending with this one, oldest first. */
function lastMonths(now: Date, n = 6): { key: string; label: string }[] {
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

/** Grouped bars: what the customer spent each month (delivered orders) next to what was refunded. */
export function SpendChart({
  orders,
  refunds,
}: {
  orders: Order[];
  refunds: Refund[];
}) {
  const months = lastMonths(new Date());
  const spent = new Map<string, number>();
  const refunded = new Map<string, number>();
  for (const o of orders)
    if (o.status === "Delivered" && o.delivered_date) {
      const k = monthKey(o.delivered_date);
      spent.set(k, (spent.get(k) ?? 0) + o.amount_inr);
    }
  for (const r of refunds)
    if (r.status !== "Rejected") {
      const k = monthKey(r.requested_on);
      refunded.set(k, (refunded.get(k) ?? 0) + r.amount_inr);
    }

  const data = months.map((m) => ({
    ...m,
    spent: spent.get(m.key) ?? 0,
    refunded: refunded.get(m.key) ?? 0,
  }));
  const top = niceMax(Math.max(...data.flatMap((d) => [d.spent, d.refunded])));
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((f) => f * top);
  const total = data.reduce((s, d) => s + d.spent, 0);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <div>
          <CardTitle>Spend and refunds by month</CardTitle>
          <p className="mt-0.5 text-xs text-faint">
            Delivered orders and non-rejected refunds, last 6 months
          </p>
        </div>
        <ul className="flex items-center gap-4 text-xs text-subtle">
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-accent" /> Spent
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-warning" /> Refunded
          </li>
        </ul>
      </CardHeader>
      <div
        role="img"
        aria-label={`Monthly spend and refunds. ${data
          .map(
            (d) =>
              `${d.label}: spent ${formatInr(d.spent)}, refunded ${formatInr(d.refunded)}`,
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
                    { v: d.spent, cls: "bg-accent", name: "Spent" },
                    { v: d.refunded, cls: "bg-warning", name: "Refunded" },
                  ].map((b) => (
                    <div
                      key={b.name}
                      title={`${d.label} · ${b.name}: ${formatInr(b.v)}`}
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
        {formatInr(total)} delivered in the last 6 months
      </p>
    </Card>
  );
}

const STATUS = [
  {
    status: "Completed",
    label: "Completed",
    stroke: "var(--success)",
    dot: "bg-success",
  },
  {
    status: "Processing",
    label: "Processing",
    stroke: "var(--accent)",
    dot: "bg-accent",
  },
  {
    status: "Pending approval",
    label: "Pending approval",
    stroke: "var(--warning)",
    dot: "bg-warning",
  },
  {
    status: "Rejected",
    label: "Rejected",
    stroke: "var(--danger)",
    dot: "bg-danger",
  },
] as const;

/** A donut of the customer's refunds by status, with the count and amount for each beside it. */
export function RefundDonut({
  refunds,
  subtitle = "All refund requests on your account",
}: {
  refunds: Refund[];
  subtitle?: string;
}) {
  const rows = STATUS.map((s) => {
    const items = refunds.filter((r) => r.status === s.status);
    return {
      ...s,
      count: items.length,
      amount: items.reduce((n, r) => n + r.amount_inr, 0),
    };
  });
  const total = refunds.length;
  const R = 15.9155; // circumference 100, so a segment's length is its percentage
  const startOf = (i: number) =>
    (rows.slice(0, i).reduce((n, r) => n + r.count, 0) / total) * 100;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <div>
          <CardTitle>Refunds by status</CardTitle>
          <p className="mt-0.5 text-xs text-faint">{subtitle}</p>
        </div>
      </CardHeader>
      {total === 0 ? (
        <EmptyState icon={<ReceiptIcon />} title="No refunds yet">
          Ask the assistant for a refund and its progress shows up here.
        </EmptyState>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 p-5">
          <div
            role="img"
            aria-label={`Refunds by status: ${rows.map((r) => `${r.count} ${r.label}`).join(", ")}`}
            className="relative size-40 shrink-0"
          >
            <svg viewBox="0 0 36 36" className="size-full -rotate-90">
              <circle
                cx="18"
                cy="18"
                r={R}
                fill="none"
                stroke="var(--muted)"
                strokeWidth="4.5"
              />
              {rows.map((r, i) => {
                if (r.count === 0) return null;
                const len = (r.count / total) * 100;
                return (
                  <circle
                    key={r.status}
                    cx="18"
                    cy="18"
                    r={R}
                    fill="none"
                    stroke={r.stroke}
                    strokeWidth="4.5"
                    strokeDasharray={`${Math.max(len - 0.8, 0.2)} ${100 - Math.max(len - 0.8, 0.2)}`}
                    strokeDashoffset={-startOf(i)}
                  >
                    <title>{`${r.label}: ${r.count} (${formatInr(r.amount)})`}</title>
                  </circle>
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-semibold tabular-nums">
                {total}
              </span>
              <span className="text-xs text-subtle">refunds</span>
            </div>
          </div>
          <ul className="w-full space-y-2 text-sm">
            {rows.map((r) => (
              <li key={r.status} className="flex items-center gap-2.5">
                <span className={`size-2.5 shrink-0 rounded-sm ${r.dot}`} />
                <span className="flex-1">{r.label}</span>
                <span className="text-xs text-faint tabular-nums">
                  {formatInr(r.amount)}
                </span>
                <span className="w-7 text-right font-medium tabular-nums">
                  {r.count}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
