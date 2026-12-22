import type { ReactNode } from "react";
import { AppFrame } from "@/components/layout/app-frame";
import { Brand } from "@/components/layout/brand";
import type { SessionUser } from "@/lib/types";

/** The frame around every signed-in page. `data-role` re-colours everything inside it for the role. */
export function AppShell({
  user,
  sidebarCollapsed = false,
  children,
}: {
  user: SessionUser;
  sidebarCollapsed?: boolean;
  children: ReactNode;
}) {
  return (
    <AppFrame user={user} defaultCollapsed={sidebarCollapsed}>
      {children}
    </AppFrame>
  );
}

/** What shows while the session is being checked; the same top bar height as the real frame, so nothing jumps. */
export function AppShellSkeleton({ children }: { children?: ReactNode }) {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="flex h-[var(--topbar-h)] items-center border-b border-line bg-surface px-3">
        <Brand />
      </header>
      <main>{children}</main>
    </div>
  );
}
