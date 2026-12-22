import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminDashboard } from "@/features/admin/admin-dashboard";
import { CustomerDashboard } from "@/features/customer/customer-dashboard";
import { DashboardSkeleton } from "@/features/dashboard-skeleton";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard · Refund Desk" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

/** One URL, two screens: the role decides which, and it is read from the API, never from the browser. */
async function Dashboard() {
  const user = await requireSession();
  return user.role === "admin" ? (
    <AdminDashboard user={user} />
  ) : (
    <CustomerDashboard user={user} />
  );
}
