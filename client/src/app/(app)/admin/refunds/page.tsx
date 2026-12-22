import type { Metadata } from "next";
import { Suspense } from "react";
import { RefundRequests } from "@/features/admin/refund-requests";
import { ListSkeleton } from "@/features/dashboard-skeleton";
import { Page, PageHeader } from "@/components/layout/page";
import { getAdminOverview } from "@/lib/data";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Refund requests · Refund Desk" };

export default function RefundrequestsPage() {
  return (
    <Page>
      <PageHeader
        title="Refund requests"
        subtitle="Every refund request customers have raised, and where each one stands."
      />
      <Suspense fallback={<ListSkeleton />}>
        <Refundrequests />
      </Suspense>
    </Page>
  );
}

async function Refundrequests() {
  await requireRole("admin");
  const { refunds, products } = await getAdminOverview();
  return <RefundRequests refunds={refunds} products={products} />;
}
