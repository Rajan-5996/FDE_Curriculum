import { ApprovalCard } from "@/features/admin/approval-card";
import { AutoRefresh } from "@/features/admin/auto-refresh";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  CheckIcon,
  ClockIcon,
  InboxIcon,
  UsersIcon,
} from "@/components/ui/icons";
import { getPending } from "@/lib/data";
import type { ReactNode } from "react";
import type { SessionUser } from "@/lib/types";

/** What an admin sees: the refunds waiting for a decision. Admins don't chat with the assistant. */
export async function AdminDashboard({ user }: { user: SessionUser }) {
  const queue = (await getPending()).filter((item) => item.can_decide);

  const customers = new Set(queue.map((i) => i.customer_id)).size;
  // The longest wait is the one with the earliest timestamp (ISO strings sort in time order).
  const longest = [...queue]
    .filter((i) => i.waiting_since)
    .sort((a, b) => a.waiting_since!.localeCompare(b.waiting_since!))[0];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-[1.75rem]">
            Approvals
          </h1>
          <p className="text-[15px] text-subtle">
            Signed in as{" "}
            <span className="font-medium text-fg">{user.username}</span>.
            Nothing is paid out until you approve it.
          </p>
        </div>
        <AutoRefresh />
      </div>

      <section aria-label="Summary" className="grid gap-4 sm:grid-cols-3">
        <Stat
          icon={<InboxIcon />}
          label="Waiting for you"
          value={String(queue.length)}
        />
        <Stat
          icon={<UsersIcon />}
          label="Customers"
          value={String(customers)}
        />
        <Stat
          icon={<ClockIcon />}
          label="Longest wait"
          value={longest?.waiting.replace(" ago", "") ?? "—"}
        />
      </section>

      <section aria-label="Approval queue" className="space-y-4">
        {queue.length === 0 ? (
          <Card>
            <EmptyState icon={<CheckIcon />} title="You're all caught up">
              New refund requests appear here as soon as a customer asks for
              one. This page checks again every 30 seconds.
            </EmptyState>
          </Card>
        ) : (
          queue.map((item) => (
            <ApprovalCard
              key={`${item.customer_id}:${item.thread_id}`}
              customerId={item.customer_id}
              threadId={item.thread_id}
              waiting={item.waiting}
              actions={item.pending}
            />
          ))
        )}
      </section>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <Card className="flex items-center gap-4 p-5">
      <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-xl text-accent-strong">
        {icon}
      </span>
      <div className="min-w-0 leading-tight">
        <p className="text-[13px] text-subtle">{label}</p>
        <p className="mt-1 truncate text-2xl font-semibold tracking-tight tabular-nums">
          {value}
        </p>
      </div>
    </Card>
  );
}
