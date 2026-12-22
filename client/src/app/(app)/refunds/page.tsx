import type { Metadata } from "next";
import { Suspense } from "react";
import { RefundsList } from "@/features/customer/refunds-list";
import { ListSkeleton } from "@/features/dashboard-skeleton";
import { Page, PageHeader } from "@/components/layout/page";
import { getOverview } from "@/lib/data";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Refunds · Refund Desk" };

export default function RefundsPage() {
  return (
    <Page>
      <PageHeader
        title="Refunds"
        subtitle="Every refund you have asked for, and how far it has got."
      />
      <Suspense fallback={<ListSkeleton />}>
        <Refunds />
      </Suspense>
    </Page>
  );
}

async function Refunds() {
  await requireRole("user");
  const { refunds, products } = await getOverview();
  return <RefundsList refunds={refunds} products={products} />;
}
