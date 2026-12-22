"use client";

import { Priority, TICKET_TYPE } from "@/features/customer/status";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column, type Tab } from "@/components/ui/data-table";
import { DetailList } from "@/components/ui/detail-list";
import { TicketIcon } from "@/components/ui/icons";
import { formatDate } from "@/lib/format";
import type { AdminTicket } from "@/lib/types";

const TABS: Tab<AdminTicket>[] = [
  { value: "all", label: "All", test: () => true },
  {
    value: "complaint",
    label: "Complaints",
    test: (t) => t.type === "complaint",
  },
  {
    value: "human_agent",
    label: "Human agent",
    test: (t) => t.type === "human_agent",
  },
  { value: "high", label: "High priority", test: (t) => t.priority === "high" },
];

const COLUMNS: Column<AdminTicket>[] = [
  {
    id: "id",
    header: "Ticket",
    cell: (t) => <span className="font-mono text-[0.8125rem]">#{t.id}</span>,
    sort: (t) => t.id,
    csv: (t) => t.id,
  },
  {
    id: "customer",
    header: "Customer",
    cell: (t) => (
      <span>
        <span className="font-medium">{t.customer_name}</span>
        <span className="ml-2 font-mono text-xs text-faint">
          {t.customer_id}
        </span>
      </span>
    ),
    sort: (t) => t.customer_name,
    csv: (t) => `${t.customer_name} (${t.customer_id})`,
  },
  {
    id: "type",
    header: "Type",
    cell: (t) => <Badge>{TICKET_TYPE[t.type] ?? t.type}</Badge>,
    sort: (t) => t.type,
    csv: (t) => t.type,
  },
  {
    id: "priority",
    header: "Priority",
    cell: (t) => <Priority priority={t.priority} />,
    sort: (t) => t.priority,
    csv: (t) => t.priority,
  },
  {
    id: "summary",
    header: "Summary",
    cell: (t) => (
      <span className="line-clamp-1 max-w-md text-subtle">{t.summary}</span>
    ),
    csv: (t) => t.summary,
    from: "lg",
  },
  {
    id: "created",
    header: "Created",
    cell: (t) => <span className="text-subtle">{formatDate(t.created)}</span>,
    sort: (t) => t.created,
    csv: (t) => t.created,
    from: "sm",
  },
];

/** Tickets customers raised through the assistant: complaints and requests for a person. */
export function TicketsBoard({ tickets }: { tickets: AdminTicket[] }) {
  return (
    <DataTable
      rows={tickets}
      columns={COLUMNS}
      rowKey={(t) => String(t.id)}
      searchText={(t) =>
        `${t.id} ${t.customer_name} ${t.customer_id} ${t.type} ${t.summary}`
      }
      searchPlaceholder="Search tickets"
      tabs={TABS}
      defaultSort={{ id: "created", dir: "desc" }}
      exportName="tickets"
      noun="tickets"
      emptyIcon={<TicketIcon />}
      emptyTitle="No tickets"
      emptyHint="Tickets appear here when a customer confirms one with the assistant."
      detailTitle={(t) => `Ticket #${t.id}`}
      detailSubtitle={(t) => `${t.customer_name} · ${t.customer_id}`}
      renderDetail={(t) => (
        <DetailList
          items={[
            ["Customer", `${t.customer_name} (${t.customer_id})`],
            ["Type", TICKET_TYPE[t.type] ?? t.type],
            ["Priority", <Priority key="p" priority={t.priority} />],
            ["Created", formatDate(t.created)],
            ["Summary", t.summary],
          ]}
        />
      )}
    />
  );
}
