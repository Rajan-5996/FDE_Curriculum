import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CustomerLineageView } from "@/features/admin/customer-lineage";
import { ListSkeleton } from "@/features/dashboard-skeleton";
import { Page, PageHeader } from "@/components/layout/page";
import { getCustomerLineage } from "@/lib/data";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Customer · Refund Desk" };

type Params = Promise<{ customerId: string }>;

export default function CustomerPage({ params }: { params: Params }) {
  return (
    <Page>
      <PageHeader
        title="Customer lineage"
        subtitle="From the customer to their orders, the vendors behind each product, and every refund."
      />
      <Suspense fallback={<ListSkeleton />}>
        <Customer params={params} />
      </Suspense>
    </Page>
  );
}

async function Customer({ params }: { params: Params }) {
  await requireRole("admin");
  const { customerId } = await params;
  const data = await getCustomerLineage(customerId);
  if (!data) notFound();
  return <CustomerLineageView data={data} />;
}
