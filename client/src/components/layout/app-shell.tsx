import type { ReactNode } from "react";
import { logout } from "@/features/auth/actions";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LogoutIcon } from "@/components/ui/icons";
import { Brand } from "@/components/layout/brand";
import { CustomerSidebar } from "@/components/layout/customer-sidebar";
import type { SessionUser } from "@/lib/types";

const ROLE_LABEL = { admin: "Admin", user: "Customer" } as const;

function UserMenu({ user }: { user: SessionUser }) {
  return (
    <div className="flex items-center gap-3">
      <div className="hidden items-center gap-3 sm:flex">
        <div className="text-right leading-tight">
          <p className="text-sm font-medium">{user.username}</p>
          <p className="text-xs text-subtle">
            {user.role === "admin" ? "Approvals team" : "Customer account"}
          </p>
        </div>
        <Avatar name={user.username} />
      </div>
      <Badge tone="accent">{ROLE_LABEL[user.role]}</Badge>
      <form action={logout}>
        <Button type="submit" variant="ghost" size="sm" aria-label="Log out">
          <LogoutIcon className="text-base" />
          <span className="hidden sm:inline">Log out</span>
        </Button>
      </form>
    </div>
  );
}

/**
 * The frame around every signed-in page. `data-role` re-colours everything inside it for the role.
 * Both roles get the collapsible sidebar; the role decides which links it shows.
 */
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
    <div data-role={user.role} className="flex min-h-dvh bg-canvas">
      <CustomerSidebar role={user.role} defaultCollapsed={sidebarCollapsed} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface/80 px-4 backdrop-blur-xl sm:px-6">
          <Brand className="lg:invisible" />
          <UserMenu user={user} />
        </header>
        <main className="flex min-w-0 flex-1 flex-col">{children}</main>
      </div>
    </div>
  );
}

/** What shows while the session is being checked; the same size as the real frame, so nothing jumps. */
export function AppShellSkeleton({ children }: { children?: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Brand />
          <div className="h-9 w-40 animate-pulse-soft rounded-full bg-muted" />
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {children}
      </main>
    </div>
  );
}
