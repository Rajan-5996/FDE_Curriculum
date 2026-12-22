import type { Metadata } from "next";
import { Suspense } from "react";
import { TicketsList } from "@/features/customer/tickets-list";
import { ListSkeleton } from "@/features/dashboard-skeleton";
import { Page, PageHeader } from "@/components/layout/page";
import { getOverview } from "@/lib/data";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Tickets · Refund Desk" };

export default function TicketsPage() {
  return (
    <Page>
      <PageHeader
        title="Tickets"
        subtitle="What you have raised with our team."
      />
      <Suspense fallback={<ListSkeleton />}>
        <Tickets />
      </Suspense>
    </Page>
  );
}

async function Tickets() {
  await requireRole("user");
  const { tickets } = await getOverview();
  return <TicketsList tickets={tickets} />;
}
