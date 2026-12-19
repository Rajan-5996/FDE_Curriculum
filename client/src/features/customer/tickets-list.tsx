import { Priority, TICKET_TYPE } from "@/features/customer/status";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { TicketIcon } from "@/components/ui/icons";
import { formatDate } from "@/lib/format";
import { at } from "@/lib/motion";
import type { Ticket } from "@/lib/types";

export function TicketsList({ tickets }: { tickets: Ticket[] }) {
  if (tickets.length === 0)
    return (
      <Card className="reveal" style={at(1)}>
        <EmptyState icon={<TicketIcon />} title="No tickets">
          Ask the assistant to talk to a person, or tell it about a problem, and
          the ticket shows up here.
        </EmptyState>
      </Card>
    );
  return (
    <ul className="space-y-3">
      {tickets.map((t, i) => (
        <li key={t.id} className="reveal" style={at(i + 1)}>
          <Card className="lift flex flex-wrap items-start gap-4 p-5">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-lg text-accent-strong">
              <TicketIcon />
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[15px] font-medium">Ticket #{t.id}</p>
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
  );
}
