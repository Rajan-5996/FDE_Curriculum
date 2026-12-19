"use client";

import { useState } from "react";
import { NavLink } from "@/components/layout/nav-link";
import { Brand } from "@/components/layout/brand";
import {
  BoxIcon,
  ChatIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  HomeIcon,
  InboxIcon,
  UsersIcon,
  ReceiptIcon,
  TicketIcon,
} from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { SIDEBAR_COOKIE } from "@/lib/sidebar";

export type NavCounts = { orders?: number; refunds?: number; tickets?: number };

const ADMIN_ITEMS = [
  { href: "/dashboard", label: "Approvals", icon: <InboxIcon /> },
  { href: "/admin/refunds", label: "Refund requests", icon: <ReceiptIcon /> },
  { href: "/admin/tickets", label: "Tickets", icon: <TicketIcon /> },
  { href: "/admin/customers", label: "Customers", icon: <UsersIcon /> },
] as const;

const ITEMS = [
  { href: "/dashboard", label: "Overview", icon: <HomeIcon /> },
  { href: "/chat", label: "Assistant", icon: <ChatIcon /> },
  { href: "/orders", label: "Orders", icon: <BoxIcon />, key: "orders" },
  { href: "/refunds", label: "Refunds", icon: <ReceiptIcon />, key: "refunds" },
  { href: "/tickets", label: "Tickets", icon: <TicketIcon />, key: "tickets" },
] as const;

/**
 * The main sidebar. Wide screens get a column that folds down to an icon rail; small screens get a
 * scrolling row under the top bar. The folded state is kept in a cookie the server reads, so a reload
 * starts in the right state with no flash.
 */
export function CustomerSidebar({
  role = "user",
  counts = {},
  defaultCollapsed = false,
}: {
  role?: "user" | "admin";
  counts?: NavCounts;
  defaultCollapsed?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  }

  const items: readonly {
    href: string;
    label: string;
    icon: React.ReactNode;
    key?: keyof NavCounts;
  }[] = role === "admin" ? ADMIN_ITEMS : ITEMS;
  const links = (compact: boolean) =>
    items.map((item) => (
      <NavLink
        key={item.href}
        href={item.href}
        icon={item.icon}
        collapsed={compact}
        count={item.key ? counts[item.key] : undefined}
      >
        {item.label}
      </NavLink>
    ));

  return (
    <>
      <aside
        data-collapsed={collapsed}
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col gap-6 border-r border-line bg-surface py-5 transition-[width,padding] duration-300 ease-[cubic-bezier(0.2,0.7,0.2,1)] lg:flex",
          collapsed ? "w-[4.5rem] px-3" : "w-60 px-3",
        )}
      >
        <div
          className={cn(
            "flex items-center",
            collapsed ? "justify-center" : "px-2",
          )}
        >
          {collapsed ? (
            <Brand showText={false} />
          ) : (
            <Brand className="animate-[fade-in_0.3s_ease-out]" />
          )}
        </div>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {links(collapsed)}
        </nav>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={cn(
            "mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-subtle transition-colors hover:bg-muted hover:text-fg",
            collapsed && "justify-center px-0",
          )}
        >
          <span className="text-lg">
            {collapsed ? <ChevronsRightIcon /> : <ChevronsLeftIcon />}
          </span>
          {!collapsed && <span>Collapse</span>}
        </button>
      </aside>
      <nav
        aria-label="Main"
        className="scroll-soft sticky top-16 z-20 flex gap-1 overflow-x-auto border-b border-line bg-surface/90 px-3 py-2 backdrop-blur-xl lg:hidden"
      >
        {links(false)}
      </nav>
    </>
  );
}
