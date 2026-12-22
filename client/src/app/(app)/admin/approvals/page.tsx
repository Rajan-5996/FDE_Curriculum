import type { Metadata } from "next";
import { Suspense } from "react";
import { ApprovalQueue } from "@/features/admin/approval-queue";
import { ListSkeleton } from "@/features/dashboard-skeleton";
import { Page } from "@/components/layout/page";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Approvals · Refund Desk" };

export default function ApprovalsPage() {
  return (
    <Suspense
      fallback={
        <Page>
          <ListSkeleton />
        </Page>
      }
    >
      <Approvals />
    </Suspense>
  );
}

async function Approvals() {
  await requireRole("admin");
  return <ApprovalQueue />;
}
