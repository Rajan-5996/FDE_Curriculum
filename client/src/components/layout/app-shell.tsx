import type { ReactNode } from "react";
import { logout } from "@/features/auth/actions";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LogoutIcon } from "@/components/ui/icons";
import { Brand } from "@/components/layout/brand";
import type { SessionUser } from "@/lib/types";

const ROLE_LABEL = { admin: "Admin", user: "Customer" } as const;

/** The frame around every signed-in page. `data-role` re-colours everything inside it for the role. */
export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: ReactNode;
}) {
  return (
    <div data-role={user.role} className="flex min-h-dvh flex-col bg-canvas">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Brand />
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-3 sm:flex">
              <div className="text-right leading-tight">
                <p className="text-sm font-medium">{user.username}</p>
                <p className="text-xs text-subtle">
                  {user.role === "admin"
                    ? "Approvals team"
                    : "Customer account"}
                </p>
              </div>
              <Avatar name={user.username} />
            </div>
            <Badge tone="accent">{ROLE_LABEL[user.role]}</Badge>
            <form action={logout}>
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                aria-label="Log out"
              >
                <LogoutIcon className="text-base" />
                <span className="hidden sm:inline">Log out</span>
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {children}
      </main>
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
