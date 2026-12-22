"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRightIcon } from "@/components/ui/icons";

type Crumb = { label: string; href?: string };

/** Where each page sits in the console. A crumb with no href is a group heading, not a page. */
function trail(path: string, role: "admin" | "user"): Crumb[] {
  const home: Crumb = { label: "Home", href: "/dashboard" };
  const map: Record<string, Crumb[]> = {
    "/dashboard": [{ label: role === "admin" ? "Approvals" : "Overview" }],
    "/chat": [{ label: "Assistant" }],
    "/orders": [{ label: "Resources" }, { label: "Orders" }],
    "/refunds": [{ label: "Resources" }, { label: "Refunds" }],
    "/tickets": [{ label: "Resources" }, { label: "Tickets" }],
    "/admin/refunds": [{ label: "Operations" }, { label: "Refund requests" }],
    "/admin/tickets": [{ label: "Operations" }, { label: "Tickets" }],
    "/admin/customers": [{ label: "Directory" }, { label: "Customers" }],
  };
  if (path.startsWith("/chat/"))
    return [
      home,
      { label: "Assistant", href: "/chat" },
      { label: "Conversation" },
    ];
  return [home, ...(map[path] ?? [])];
}

/** The page's place in the console, shown in the top bar. */
export function Breadcrumbs({ role }: { role: "admin" | "user" }) {
  const crumbs = trail(usePathname(), role);
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex items-center gap-1 text-[0.8125rem] whitespace-nowrap text-subtle">
        {crumbs.map((c, i) => (
          <li key={c.label} className="flex items-center gap-1">
            {i > 0 && <ChevronRightIcon className="text-faint" />}
            {c.href && i < crumbs.length - 1 ? (
              <Link href={c.href} className="hover:text-fg hover:underline">
                {c.label}
              </Link>
            ) : (
              <span
                aria-current={i === crumbs.length - 1 ? "page" : undefined}
                className={
                  i === crumbs.length - 1 ? "font-medium text-fg" : undefined
                }
              >
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
