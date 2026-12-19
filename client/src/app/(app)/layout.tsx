import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { AppShell, AppShellSkeleton } from "@/components/layout/app-shell";
import { DashboardSkeleton } from "@/features/dashboard-skeleton";
import { requireSession } from "@/lib/session";
import { SIDEBAR_COOKIE } from "@/lib/sidebar";

/** Everything under (app) needs a login. The session is read behind Suspense, as Cache Components requires. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <AppShellSkeleton>
          <DashboardSkeleton />
        </AppShellSkeleton>
      }
    >
      <Gate>{children}</Gate>
    </Suspense>
  );
}

async function Gate({ children }: { children: ReactNode }) {
  const user = await requireSession();
  const collapsed =
    (await cookies()).get(SIDEBAR_COOKIE)?.value === "collapsed";
  return (
    <AppShell user={user} sidebarCollapsed={collapsed}>
      {children}
    </AppShell>
  );
}
