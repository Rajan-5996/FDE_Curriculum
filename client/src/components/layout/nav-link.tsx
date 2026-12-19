"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** A sidebar link that lights up when its section is the current page. `match` is the path prefix it owns. */
export function NavLink({
  href,
  match = href,
  icon,
  count,
  collapsed = false,
  children,
}: {
  href: string;
  match?: string;
  icon: ReactNode;
  count?: number;
  collapsed?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const active = pathname === match || pathname.startsWith(`${match}/`);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      title={collapsed && typeof children === "string" ? children : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
        collapsed && "justify-center px-0",
        active
          ? "bg-accent/12 text-accent-strong"
          : "text-subtle hover:bg-muted hover:text-fg",
      )}
    >
      <span className="text-lg">{icon}</span>
      {!collapsed && <span className="flex-1 truncate">{children}</span>}
      {!collapsed && count !== undefined && count > 0 && (
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-xs tabular-nums",
            active ? "bg-accent/16" : "bg-muted text-faint",
          )}
        >
          {count}
        </span>
      )}
    </Link>
  );
}
