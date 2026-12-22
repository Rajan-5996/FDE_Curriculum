"use client";

import { Brand } from "@/components/layout/brand";
import { NavLink } from "@/components/layout/nav-link";
import { SideGraphics } from "@/components/layout/side-graphics";
import type { NavSection } from "@/components/layout/nav";
import { cn } from "@/lib/cn";
import { panels } from "@/lib/panels";

/** The grouped link list, used by both the fixed sidebar and the mobile drawer. */
export function NavSections({
  sections,
  collapsed,
}: {
  sections: NavSection[];
  collapsed: boolean;
}) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-4">
      {sections.map((s, i) => (
        <div key={s.heading ?? i} className="flex flex-col gap-0.5">
          {s.heading && (
            <>
              {/* the heading folds away as the sidebar narrows, and a thin rule fades in where it was */}
              <p
                aria-hidden={collapsed || undefined}
                className={cn(
                  "overflow-hidden px-3 text-[0.6875rem] font-medium tracking-wide whitespace-nowrap text-white/50 uppercase transition-[max-height,opacity,padding] duration-200 ease-out",
                  collapsed
                    ? "max-h-0 pb-0 opacity-0"
                    : "max-h-6 pb-1 opacity-100",
                )}
              >
                {s.heading}
              </p>
              <div
                aria-hidden="true"
                className={cn(
                  "mx-3 bg-white/20 transition-[height,margin,opacity] duration-200",
                  collapsed ? "my-1 h-px opacity-100" : "my-0 h-0 opacity-0",
                )}
              />
            </>
          )}
          {s.items.map((item) => (
            <NavLink
              key={item.href}
              href={item.href}
              icon={item.icon}
              collapsed={collapsed}
              // the Assistant option also brings out the chat history, which lives beside the conversation
              onClick={
                item.href === "/chat" ? () => panels.setChats(true) : undefined
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
}

/**
 * The wide-screen sidebar: a full-height column with the logo at its top. Folds to an icon rail.
 * It sits beside the top bar and the page, so opening it squeezes both.
 */
export function Sidebar({
  sections,
  collapsed,
}: {
  sections: NavSection[];
  collapsed: boolean;
}) {
  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        "side-surface sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden border-r border-white/10 transition-[width] duration-300 ease-[cubic-bezier(0.2,0.7,0.2,1)] lg:flex",
        collapsed ? "w-15" : "w-60",
      )}
    >
      <SideGraphics />
      <div className="relative z-10 flex h-[var(--topbar-h)] shrink-0 items-center border-b border-white/15 px-2">
        <Brand onDark className="px-3 whitespace-nowrap" />
      </div>
      <div
        className={cn(
          "scroll-soft relative z-10 min-h-0 flex-1 overflow-x-hidden overflow-y-auto py-3 transition-[padding] duration-300",
          collapsed ? "px-2" : "px-2.5",
        )}
      >
        <NavSections sections={sections} collapsed={collapsed} />
      </div>
    </aside>
  );
}
