"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { DataTable, type Column } from "@/components/ui/data-table";
import { DetailList } from "@/components/ui/detail-list";
import { UsersIcon } from "@/components/ui/icons";
import { formatInr } from "@/lib/format";
import type { AdminCustomer } from "@/lib/types";

const COLUMNS: Column<AdminCustomer>[] = [
  {
    id: "name",
    header: "Customer",
    cell: (c) => (
      <span className="flex items-center gap-2.5">
        <Avatar name={c.name} className="size-7 text-xs" />
        <Link
          href={`/admin/customers/${c.customer_id}`}
          className="font-medium hover:text-accent-strong hover:underline"
        >
          {c.name}
        </Link>
      </span>
    ),
    sort: (c) => c.name,
    csv: (c) => c.name,
  },
  {
    id: "id",
    header: "ID",
    cell: (c) => (
      <span className="font-mono text-[0.8125rem] text-subtle">
        {c.customer_id}
      </span>
    ),
    sort: (c) => c.customer_id,
    csv: (c) => c.customer_id,
  },
  {
    id: "city",
    header: "City",
    cell: (c) => <span className="text-subtle">{c.city}</span>,
    sort: (c) => c.city,
    csv: (c) => c.city,
    from: "md",
  },
  {
    id: "email",
    header: "Email",
    cell: (c) => <span className="text-subtle">{c.email}</span>,
    sort: (c) => c.email,
    csv: (c) => c.email,
    from: "lg",
  },
  {
    id: "orders",
    header: "Orders",
    align: "right",
    cell: (c) => c.orders,
    sort: (c) => c.orders,
    csv: (c) => c.orders,
  },
  {
    id: "refunds",
    header: "Refunds",
    align: "right",
    cell: (c) => c.refunds,
    sort: (c) => c.refunds,
    csv: (c) => c.refunds,
    from: "sm",
  },
  {
    id: "tickets",
    header: "Tickets",
    align: "right",
    cell: (c) => c.tickets,
    sort: (c) => c.tickets,
    csv: (c) => c.tickets,
    from: "md",
  },
  {
    id: "spent",
    header: "Spent",
    align: "right",
    cell: (c) => formatInr(c.spent_inr),
    sort: (c) => c.spent_inr,
    csv: (c) => c.spent_inr,
  },
];

/** Every customer with what they have ordered, asked for and spent. */
export function CustomersList({ customers }: { customers: AdminCustomer[] }) {
  return (
    <DataTable
      rows={customers}
      columns={COLUMNS}
      rowKey={(c) => c.customer_id}
      searchText={(c) => `${c.name} ${c.customer_id} ${c.email} ${c.city}`}
      searchPlaceholder="Search by name, ID, email or city"
      defaultSort={{ id: "id", dir: "asc" }}
      exportName="customers"
      noun="customers"
      emptyIcon={<UsersIcon />}
      emptyTitle="No customers match"
      detailTitle={(c) => c.name}
      detailSubtitle={(c) => c.customer_id}
      detailFooter={(c) => (
        <Link
          href={`/admin/customers/${c.customer_id}`}
          className={buttonClass("primary")}
        >
          View lineage
        </Link>
      )}
      renderDetail={(c) => (
        <div className="space-y-5">
          <DetailList
            title="Profile"
            items={[
              ["Customer ID", c.customer_id],
              ["Email", c.email],
              ["City", c.city],
              ["Language", c.preferred_language],
            ]}
          />
          <DetailList
            title="Activity"
            items={[
              ["Orders", c.orders],
              ["Refunds", c.refunds],
              ["Tickets", c.tickets],
              [
                "Total spent",
                <span key="s" className="font-medium tabular-nums">
                  {formatInr(c.spent_inr)}
                </span>,
              ],
            ]}
          />
        </div>
      )}
    />
  );
}
