"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { OrderStatus } from "@/features/customer/status";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { BoxIcon, ChevronDownIcon, SearchIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { formatDate, formatInr } from "@/lib/format";
import { at } from "@/lib/motion";
import type { Order } from "@/lib/types";

type Filter = "all" | "Delivered" | "Shipped" | "Cancelled";

/** Every order with a filter, a search box and a detail panel that opens smoothly under each row. */
export function OrdersList({ orders }: { orders: Order[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set());

  const count = (s: Filter) =>
    s === "all" ? orders.length : orders.filter((o) => o.status === s).length;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter(
      (o) =>
        (filter === "all" || o.status === filter) &&
        (!q ||
          o.item.toLowerCase().includes(q) ||
          o.order_id.toLowerCase().includes(q) ||
          o.category.toLowerCase().includes(q)),
    );
  }, [orders, filter, query]);

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <div className="space-y-4">
      <div className="reveal flex flex-wrap items-center gap-3" style={at(1)}>
        <FilterTabs
          label="Filter orders by status"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: count("all") },
            {
              value: "Delivered",
              label: "Delivered",
              count: count("Delivered"),
            },
            { value: "Shipped", label: "Shipped", count: count("Shipped") },
            {
              value: "Cancelled",
              label: "Cancelled",
              count: count("Cancelled"),
            },
          ]}
        />
        <label className="relative ml-auto w-full sm:w-64">
          <span className="sr-only">Search orders</span>
          <SearchIcon className="absolute top-1/2 left-3 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search item, ID or category"
            className="h-10 w-full rounded-xl border border-line-strong bg-surface pr-3 pl-9 text-sm outline-none transition-[border-color,box-shadow] placeholder:text-faint focus:border-accent focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_16%,transparent)]"
          />
        </label>
      </div>

      {shown.length === 0 ? (
        <Card className="fade-in">
          <EmptyState icon={<BoxIcon />} title="No orders match">
            Try another status or clear the search.
          </EmptyState>
        </Card>
      ) : (
        <ul className="space-y-3">
          {shown.map((o, i) => {
            const isOpen = open.has(o.order_id);
            return (
              <li key={o.order_id} className="reveal" style={at(i)}>
                <Card className="lift overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggle(o.order_id)}
                    aria-expanded={isOpen}
                    aria-controls={`order-${o.order_id}`}
                    className="flex w-full items-center gap-4 px-5 py-4 text-left"
                  >
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-lg text-accent-strong">
                      <BoxIcon />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">
                        {o.item}
                      </span>
                      <span className="block text-xs text-faint">
                        Order #{o.order_id} · {o.category}
                      </span>
                    </span>
                    <span className="hidden text-[15px] font-semibold tabular-nums sm:block">
                      {formatInr(o.amount_inr)}
                    </span>
                    <OrderStatus status={o.status} />
                    <ChevronDownIcon
                      className={cn(
                        "shrink-0 text-lg text-faint transition-transform duration-300",
                        isOpen && "rotate-180",
                      )}
                    />
                  </button>
                  <div
                    id={`order-${o.order_id}`}
                    className="collapse"
                    data-open={isOpen}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <OrderDetails order={o} />
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs text-faint">{label}</dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  );
}

function OrderDetails({ order: o }: { order: Order }) {
  return (
    <div className="border-t border-line bg-muted/40 px-5 py-5">
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Amount">
          <span className="font-medium tabular-nums">
            {formatInr(o.amount_inr)}
          </span>
        </Field>
        <Field label="Delivered on">{formatDate(o.delivered_date)}</Field>
        <Field label="Return policy">
          {o.refundable ? `${o.window_days} days` : "Not refundable"}
          {o.policy_note && (
            <span className="block text-xs text-subtle">{o.policy_note}</span>
          )}
        </Field>
        <Field label="Return by">
          {o.return_by ? (
            <span className="flex flex-wrap items-center gap-2">
              {formatDate(o.return_by)}
              <Badge tone={o.return_open ? "success" : "neutral"}>
                {o.return_open ? "Window open" : "Window closed"}
              </Badge>
            </span>
          ) : (
            "—"
          )}
        </Field>
      </dl>
      <div className="mt-5 flex flex-wrap gap-2 text-[13px]">
        {o.refund_id && (
          <Link
            href="/refunds"
            className="rounded-full border border-line-strong bg-surface px-3.5 py-1.5 transition-colors hover:border-accent hover:bg-accent/8"
          >
            Refund {o.refund_id} →
          </Link>
        )}
        <Link
          href="/chat"
          className="rounded-full border border-line-strong bg-surface px-3.5 py-1.5 transition-colors hover:border-accent hover:bg-accent/8"
        >
          Ask the assistant about this order →
        </Link>
      </div>
    </div>
  );
}
