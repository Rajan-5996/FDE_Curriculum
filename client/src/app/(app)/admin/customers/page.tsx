import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomersList } from "@/features/admin/customers-list";
import { ListSkeleton } from "@/features/dashboard-skeleton";
import { Page, PageHeader } from "@/components/layout/page";
import { getAdminOverview } from "@/lib/data";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Customers · Refund Desk" };

export default function CustomersPage() {
  return (
    <Page>
      <PageHeader
        title="Customers"
        subtitle="Everyone on the platform, with their orders, refunds and tickets."
      />
      <Suspense fallback={<ListSkeleton />}>
        <Customers />
      </Suspense>
    </Page>
  );
}

async function Customers() {
  await requireRole("admin");
  const { customers } = await getAdminOverview();
  return <CustomersList customers={customers} />;
}
