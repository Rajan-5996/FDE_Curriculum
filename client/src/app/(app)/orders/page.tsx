import type { Metadata } from "next";
import { Suspense } from "react";
import { OrdersList } from "@/features/customer/orders-list";
import { ListSkeleton } from "@/features/dashboard-skeleton";
import { Page, PageHeader } from "@/components/layout/page";
import { getOverview } from "@/lib/data";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Orders · Refund Desk" };

export default function OrdersPage() {
  return (
    <Page>
      <PageHeader
        title="Orders"
        subtitle="Every order on your account. Open one to see its return window and policy."
      />
      <Suspense fallback={<ListSkeleton />}>
        <Orders />
      </Suspense>
    </Page>
  );
}

async function Orders() {
  await requireRole("user");
  const { orders, products } = await getOverview();
  return <OrdersList orders={orders} products={products} />;
}
