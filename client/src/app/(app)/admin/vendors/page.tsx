import type { Metadata } from "next";
import { Suspense } from "react";
import { VendorsList } from "@/features/admin/vendors-list";
import { ListSkeleton } from "@/features/dashboard-skeleton";
import { Page, PageHeader } from "@/components/layout/page";
import { getVendors } from "@/lib/data";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Vendors · Refund Desk" };

export default function VendorsPage() {
  return (
    <Page>
      <PageHeader
        title="Vendors"
        subtitle="Who sells what, who buys it, and how often it comes back."
      />
      <Suspense fallback={<ListSkeleton />}>
        <Vendors />
      </Suspense>
    </Page>
  );
}

async function Vendors() {
  await requireRole("admin");
  return <VendorsList vendors={await getVendors()} />;
}
