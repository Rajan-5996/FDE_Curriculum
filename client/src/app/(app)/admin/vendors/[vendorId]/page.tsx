import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { VendorLineageView } from "@/features/admin/vendor-lineage";
import { ListSkeleton } from "@/features/dashboard-skeleton";
import { Page, PageHeader } from "@/components/layout/page";
import { getVendorLineage } from "@/lib/data";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Vendor · Refund Desk" };

type Params = Promise<{ vendorId: string }>;

export default function VendorPage({ params }: { params: Params }) {
  return (
    <Page>
      <PageHeader
        title="Vendor lineage"
        subtitle="From the vendor to its products, the customers who bought them, and every refund."
      />
      <Suspense fallback={<ListSkeleton />}>
        <Vendor params={params} />
      </Suspense>
    </Page>
  );
}

async function Vendor({ params }: { params: Params }) {
  await requireRole("admin");
  const { vendorId } = await params;
  const data = await getVendorLineage(vendorId);
  if (!data) notFound();
  return <VendorLineageView data={data} />;
}
