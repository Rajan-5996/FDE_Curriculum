import type { Metadata } from "next";
import { Suspense } from "react";
import { TicketsBoard } from "@/features/admin/tickets-board";
import { ListSkeleton } from "@/features/dashboard-skeleton";
import { Page, PageHeader } from "@/components/layout/page";
import { getAdminOverview } from "@/lib/data";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Tickets · Refund Desk" };

export default function TicketsPage() {
  return (
    <Page>
      <PageHeader
        title="Tickets"
        subtitle="Complaints and requests for a person that customers raised."
      />
      <Suspense fallback={<ListSkeleton />}>
        <Tickets />
      </Suspense>
    </Page>
  );
}

async function Tickets() {
  await requireRole("admin");
  const { tickets } = await getAdminOverview();
  return <TicketsBoard tickets={tickets} />;
}
