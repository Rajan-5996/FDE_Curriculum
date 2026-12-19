"use client";

import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchIcon, UsersIcon } from "@/components/ui/icons";
import { formatInr } from "@/lib/format";
import { at } from "@/lib/motion";
import type { AdminCustomer } from "@/lib/types";

/** Every customer with what they have ordered, asked for and spent. Searchable by name, ID, email or city. */
export function CustomersList({ customers }: { customers: AdminCustomer[] }) {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.customer_id.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q),
    );
  }, [customers, query]);

  return (
    <div className="space-y-4">
      <div
        className="reveal flex flex-wrap items-center justify-between gap-3"
        style={at(1)}
      >
        <p className="text-sm text-subtle">
          Showing {shown.length} of {customers.length} customers
        </p>
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Search customers</span>
          <SearchIcon className="absolute top-1/2 left-3 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, ID, email or city"
            className="h-10 w-full rounded-xl border border-line-strong bg-surface pr-3 pl-9 text-sm outline-none transition-[border-color,box-shadow] placeholder:text-faint focus:border-accent focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_16%,transparent)]"
          />
        </label>
      </div>
      {shown.length === 0 ? (
        <Card className="fade-in">
          <EmptyState icon={<UsersIcon />} title="No customers match" />
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((c, i) => (
            <li key={c.customer_id} className="reveal" style={at(i)}>
              <Card className="lift h-full space-y-4 p-5">
                <div className="flex items-center gap-3">
                  <Avatar name={c.name} />
                  <div className="min-w-0 leading-tight">
                    <p className="truncate font-medium">{c.name}</p>
                    <p className="truncate text-xs text-faint">
                      {c.customer_id} · {c.city}
                    </p>
                  </div>
                </div>
                <p className="truncate text-sm text-subtle">{c.email}</p>
                <div className="flex flex-wrap gap-2">
                  <Badge>{c.orders} orders</Badge>
                  <Badge tone={c.refunds ? "accent" : "neutral"}>
                    {c.refunds} refunds
                  </Badge>
                  <Badge tone={c.tickets ? "warning" : "neutral"}>
                    {c.tickets} tickets
                  </Badge>
                </div>
                <div className="flex items-center justify-between border-t border-line pt-3 text-sm">
                  <span className="text-subtle">Spent</span>
                  <span className="font-semibold tabular-nums">
                    {formatInr(c.spent_inr)}
                  </span>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
