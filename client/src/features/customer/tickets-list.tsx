"use client";

import { Priority, TICKET_TYPE } from "@/features/customer/status";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column, type Tab } from "@/components/ui/data-table";
import { DetailList } from "@/components/ui/detail-list";
import { TicketIcon } from "@/components/ui/icons";
import { formatDate } from "@/lib/format";
import type { Ticket } from "@/lib/types";

const TABS: Tab<Ticket>[] = [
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

const COLUMNS: Column<Ticket>[] = [
  {
    id: "id",
    header: "Ticket",
    cell: (t) => <span className="font-mono text-[0.8125rem]">#{t.id}</span>,
    sort: (t) => t.id,
    csv: (t) => t.id,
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
    from: "md",
  },
  {
    id: "created",
    header: "Created",
    cell: (t) => <span className="text-subtle">{formatDate(t.created)}</span>,
    sort: (t) => t.created,
    csv: (t) => t.created,
  },
];

export function TicketsList({ tickets }: { tickets: Ticket[] }) {
  return (
    <DataTable
      rows={tickets}
      columns={COLUMNS}
      rowKey={(t) => String(t.id)}
      searchText={(t) => `${t.id} ${t.type} ${t.priority} ${t.summary}`}
      searchPlaceholder="Search tickets"
      tabs={TABS}
      defaultSort={{ id: "created", dir: "desc" }}
      exportName="tickets"
      noun="tickets"
      emptyIcon={<TicketIcon />}
      emptyTitle="No tickets"
      emptyHint="Ask the assistant to talk to a person, or tell it about a problem, and the ticket shows up here."
      detailTitle={(t) => `Ticket #${t.id}`}
      detailSubtitle={(t) => TICKET_TYPE[t.type] ?? t.type}
      renderDetail={(t) => (
        <DetailList
          items={[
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
