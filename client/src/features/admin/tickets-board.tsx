"use client";

import { useState } from "react";
import { Priority, TICKET_TYPE } from "@/features/customer/status";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { TicketIcon } from "@/components/ui/icons";
import { formatDate } from "@/lib/format";
import { at } from "@/lib/motion";
import type { AdminTicket } from "@/lib/types";

type Filter = "all" | "complaint" | "human_agent" | "high";

/** Tickets customers raised through the assistant: complaints and requests for a person. */
export function TicketsBoard({ tickets }: { tickets: AdminTicket[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const count = (f: Filter) =>
    tickets.filter((t) =>
      f === "all" ? true : f === "high" ? t.priority === "high" : t.type === f,
    ).length;
  const shown = tickets.filter((t) =>
    filter === "all"
      ? true
      : filter === "high"
        ? t.priority === "high"
        : t.type === filter,
  );

  return (
    <div className="space-y-4">
      <div
        className="reveal scroll-soft max-w-full overflow-x-auto"
        style={at(1)}
      >
        <FilterTabs
          label="Filter tickets"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: count("all") },
            {
              value: "complaint",
              label: "Complaints",
              count: count("complaint"),
            },
            {
              value: "human_agent",
              label: "Human agent",
              count: count("human_agent"),
            },
            { value: "high", label: "High priority", count: count("high") },
          ]}
        />
      </div>
      {shown.length === 0 ? (
        <Card className="fade-in">
          <EmptyState icon={<TicketIcon />} title="No tickets">
            Tickets appear here when a customer confirms one with the assistant.
          </EmptyState>
        </Card>
      ) : (
        <ul className="space-y-3">
          {shown.map((t, i) => (
            <li key={t.id} className="reveal" style={at(i)}>
              <Card className="lift flex flex-wrap items-start gap-4 p-5">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-lg text-accent-strong">
                  <TicketIcon />
                </span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[15px] font-medium">
                      #{t.id} · {t.customer_name}
                    </p>
                    <Badge className="font-mono">{t.customer_id}</Badge>
                    <Badge>{TICKET_TYPE[t.type] ?? t.type}</Badge>
                    <Priority priority={t.priority} />
                  </div>
                  <p className="text-sm text-pretty text-subtle">{t.summary}</p>
                </div>
                <p className="text-xs text-faint">{formatDate(t.created)}</p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
