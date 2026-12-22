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
  onClick,
  children,
}: {
  href: string;
  match?: string;
  icon: ReactNode;
  count?: number;
  collapsed?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const active = pathname === match || pathname.startsWith(`${match}/`);
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      title={collapsed && typeof children === "string" ? children : undefined}
      className={cn(
        "group relative flex items-center rounded-md px-3 py-2 text-sm font-medium transition-[background-color,color,gap] duration-200",
        collapsed ? "gap-0" : "gap-3",
        active
          ? "bg-white/18 text-white shadow-[inset_0_0_0_1px_oklch(1_0_0/0.12)]"
          : "text-white/70 hover:bg-white/10 hover:text-white",
      )}
    >
      {active && (
        <span
          aria-hidden="true"
          className="absolute inset-y-1.5 -left-2.5 w-0.5 rounded-full bg-white"
        />
      )}
      <span className="text-lg">{icon}</span>
      <span
        aria-hidden={collapsed || undefined}
        className={cn(
          "flex flex-1 items-center gap-2 overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-200 ease-out",
          collapsed ? "max-w-0 opacity-0" : "max-w-48 opacity-100",
        )}
      >
        <span className="flex-1 truncate">{children}</span>
        {count !== undefined && count > 0 && (
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs text-white/80 tabular-nums">
            {count}
          </span>
        )}
      </span>
    </Link>
  );
}
