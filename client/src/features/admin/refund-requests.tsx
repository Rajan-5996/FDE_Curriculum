"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { RefundStatus } from "@/features/customer/status";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterTabs } from "@/components/ui/filter-tabs";
import {
  ChevronDownIcon,
  ReceiptIcon,
  SearchIcon,
} from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { formatDate, formatInr } from "@/lib/format";
import { at } from "@/lib/motion";
import type { AdminRefund } from "@/lib/types";

type Filter =
  "all" | "Pending approval" | "Processing" | "Completed" | "Rejected";
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "Pending approval", label: "Pending" },
  { value: "Processing", label: "Processing" },
  { value: "Completed", label: "Completed" },
  { value: "Rejected", label: "Rejected" },
];

/** Every refund request from every customer, with status filters, search and a detail panel per row. */
export function RefundRequests({ refunds }: { refunds: AdminRefund[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set());

  const count = (f: Filter) =>
    f === "all" ? refunds.length : refunds.filter((r) => r.status === f).length;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return refunds.filter(
      (r) =>
        (filter === "all" || r.status === filter) &&
        (!q ||
          r.customer_name.toLowerCase().includes(q) ||
          r.customer_id.toLowerCase().includes(q) ||
          r.order_id.includes(q) ||
          r.refund_id.toLowerCase().includes(q) ||
          (r.item ?? "").toLowerCase().includes(q)),
    );
  }, [refunds, filter, query]);

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <div className="space-y-4">
      <div className="reveal flex flex-wrap items-center gap-3" style={at(1)}>
        <div className="scroll-soft max-w-full overflow-x-auto">
          <FilterTabs
            label="Filter refund requests by status"
            value={filter}
            onChange={setFilter}
            options={FILTERS.map((f) => ({ ...f, count: count(f.value) }))}
          />
        </div>
        <label className="relative ml-auto w-full sm:w-72">
          <span className="sr-only">Search refund requests</span>
          <SearchIcon className="absolute top-1/2 left-3 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search customer, order, refund or item"
            className="h-10 w-full rounded-xl border border-line-strong bg-surface pr-3 pl-9 text-sm outline-none transition-[border-color,box-shadow] placeholder:text-faint focus:border-accent focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_16%,transparent)]"
          />
        </label>
      </div>

      {shown.length === 0 ? (
        <Card className="fade-in">
          <EmptyState icon={<ReceiptIcon />} title="No refund requests match">
            Try another status or clear the search.
          </EmptyState>
        </Card>
      ) : (
        <ul className="space-y-3">
          {shown.map((r, i) => {
            const isOpen = open.has(r.refund_id);
            return (
              <li key={r.refund_id} className="reveal" style={at(i)}>
                <Card className="lift overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggle(r.refund_id)}
                    aria-expanded={isOpen}
                    aria-controls={`refund-${r.refund_id}`}
                    className="flex w-full items-center gap-4 px-5 py-4 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">
                        {r.customer_name}
                        <span className="ml-2 font-mono text-xs font-normal text-faint">
                          {r.customer_id}
                        </span>
                      </span>
                      <span className="block truncate text-xs text-faint">
                        {r.item ?? "Order"} · #{r.order_id} · {r.refund_id}
                      </span>
                    </span>
                    <span className="hidden text-[15px] font-semibold tabular-nums sm:block">
                      {formatInr(r.amount_inr)}
                    </span>
                    <RefundStatus status={r.status} />
                    <ChevronDownIcon
                      className={cn(
                        "shrink-0 text-lg text-faint transition-transform duration-300",
                        isOpen && "rotate-180",
                      )}
                    />
                  </button>
                  <div
                    id={`refund-${r.refund_id}`}
                    className="collapse"
                    data-open={isOpen}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="border-t border-line bg-muted/40 px-5 py-5">
                        <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                          {[
                            ["Amount", formatInr(r.amount_inr)],
                            ["Requested", formatDate(r.requested_on)],
                            ["Category", r.category ?? "—"],
                            ["Decided by", r.decided_by ?? "Not decided yet"],
                          ].map(([k, v]) => (
                            <div key={k}>
                              <dt className="text-xs text-faint">{k}</dt>
                              <dd className="mt-1 font-medium">{v}</dd>
                            </div>
                          ))}
                          <div className="sm:col-span-2 lg:col-span-4">
                            <dt className="text-xs text-faint">
                              Customer&apos;s reason
                            </dt>
                            <dd className="mt-1 text-pretty">{r.reason}</dd>
                          </div>
                        </dl>
                        {r.status === "Pending approval" && (
                          <Link
                            href="/dashboard"
                            className="mt-5 inline-flex rounded-full border border-line-strong bg-surface px-3.5 py-1.5 text-[13px] transition-colors hover:border-accent hover:bg-accent/8"
                          >
                            Decide in the approval queue →
                          </Link>
                        )}
                      </div>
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
