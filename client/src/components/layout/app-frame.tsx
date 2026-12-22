"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { logout } from "@/features/auth/actions";
import { Brand } from "@/components/layout/brand";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import {
  CommandPalette,
  type Command,
} from "@/components/layout/command-palette";
import type { NavSection } from "@/components/layout/nav";
import { SideGraphics } from "@/components/layout/side-graphics";
import { NavSections, Sidebar } from "@/components/layout/sidebar";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  BoxIcon,
  ChatIcon,
  ChevronDownIcon,
  HomeIcon,
  InboxIcon,
  LogoutIcon,
  MenuIcon,
  MonitorIcon,
  MoonIcon,
  ReceiptIcon,
  SettingsIcon,
  SunIcon,
  TicketIcon,
  UnpinIcon,
  StoreIcon,
  UsersIcon,
} from "@/components/ui/icons";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "@/components/ui/menu";
import { cn } from "@/lib/cn";
import { panels, setChatSlot, useChatsOpen } from "@/lib/panels";
import { useDensity, useTheme } from "@/lib/prefs";
import { SIDEBAR_COOKIE } from "@/lib/sidebar";
import type { SessionUser } from "@/lib/types";

const CUSTOMER_NAV: NavSection[] = [
  { items: [{ href: "/dashboard", label: "Overview", icon: <HomeIcon /> }] },
  {
    heading: "Support",
    items: [{ href: "/chat", label: "Assistant", icon: <ChatIcon /> }],
  },
  {
    heading: "Resources",
    items: [
      { href: "/orders", label: "Orders", icon: <BoxIcon /> },
      { href: "/refunds", label: "Refunds", icon: <ReceiptIcon /> },
      { href: "/tickets", label: "Tickets", icon: <TicketIcon /> },
    ],
  },
];

const ADMIN_NAV: NavSection[] = [
  { items: [{ href: "/dashboard", label: "Overview", icon: <HomeIcon /> }] },
  {
    heading: "Operations",
    items: [
      { href: "/chat", label: "Assistant", icon: <ChatIcon /> },
      { href: "/admin/approvals", label: "Approvals", icon: <InboxIcon /> },
      {
        href: "/admin/refunds",
        label: "Refund requests",
        icon: <ReceiptIcon />,
      },
      { href: "/admin/tickets", label: "Tickets", icon: <TicketIcon /> },
    ],
  },
  {
    heading: "Directory",
    items: [
      { href: "/admin/customers", label: "Customers", icon: <UsersIcon /> },
      { href: "/admin/vendors", label: "Vendors", icon: <StoreIcon /> },
    ],
  },
];

const ROLE_LABEL = { admin: "Admin", user: "Customer" } as const;

function PreferenceMenu() {
  const [theme, setTheme] = useTheme();
  const [density, setDensity] = useDensity();
  return (
    <Menu
      label="Preferences"
      trigger={() => (
        <span className="inline-flex size-8 items-center justify-center text-lg text-subtle">
          <SettingsIcon />
        </span>
      )}
    >
      <MenuLabel>Theme</MenuLabel>
      <MenuItem
        icon={<SunIcon />}
        checked={theme === "light"}
        onSelect={() => setTheme("light")}
      >
        Light
      </MenuItem>
      <MenuItem
        icon={<MoonIcon />}
        checked={theme === "dark"}
        onSelect={() => setTheme("dark")}
      >
        Dark
      </MenuItem>
      <MenuItem
        icon={<MonitorIcon />}
        checked={theme === "system"}
        onSelect={() => setTheme("system")}
      >
        Match system
      </MenuItem>
      <MenuSeparator />
      <MenuLabel>Table density</MenuLabel>
      <MenuItem
        checked={density === "comfortable"}
        onSelect={() => setDensity("comfortable")}
      >
        Comfortable
      </MenuItem>
      <MenuItem
        checked={density === "compact"}
        onSelect={() => setDensity("compact")}
      >
        Compact
      </MenuItem>
    </Menu>
  );
}

function AccountMenu({
  user,
  onSignOut,
}: {
  user: SessionUser;
  onSignOut: () => void;
}) {
  return (
    <Menu
      label="Account"
      trigger={() => (
        <span className="flex items-center gap-2 py-0.5 pr-1.5 pl-1">
          <Avatar name={user.username} className="size-7 text-xs" />
          <span className="hidden text-sm font-medium sm:block">
            {user.username}
          </span>
          <ChevronDownIcon className="hidden text-faint sm:block" />
        </span>
      )}
    >
      <div className="flex items-center gap-3 px-2.5 py-2.5">
        <Avatar name={user.username} />
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-medium">{user.username}</p>
          <p className="text-xs text-subtle">
            {user.role === "admin"
              ? "Approvals team"
              : `Customer ${user.customerId}`}
          </p>
        </div>
        <Badge tone="accent" className="ml-auto">
          {ROLE_LABEL[user.role]}
        </Badge>
      </div>
      <MenuSeparator />
      <MenuItem icon={<LogoutIcon />} onSelect={onSignOut}>
        Sign out
      </MenuItem>
    </Menu>
  );
}

/**
 * The console frame: a top bar (navigation toggle, global search, preferences, account), a grouped
 * sidebar that folds to an icon rail, and an off-canvas navigation drawer on small screens.
 * The folded state is kept in a cookie the server reads, so a reload starts in the right state.
 */
export function AppFrame({
  user,
  defaultCollapsed,
  children,
}: {
  user: SessionUser;
  defaultCollapsed: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  // the chat history overlay and the main sidebar take turns: while it is open, the sidebar stays folded
  const chatsOpen = useChatsOpen();
  const onChat = usePathname().startsWith("/chat");
  const chatsShown = chatsOpen && onChat;
  const folded = collapsed || chatsShown;
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const signOut = useRef<HTMLFormElement>(null);
  const [, setTheme] = useTheme();
  const [, setDensity] = useDensity();
  const sections = user.role === "admin" ? ADMIN_NAV : CUSTOMER_NAV;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      } else if (e.key === "Escape") setDrawer(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  function toggleCollapsed() {
    const next = !folded;
    if (!next) panels.setChats(false); // opening the main sidebar closes the chat history
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  }

  /** Wide screens fold the sidebar to its icon rail; small screens slide the navigation drawer in. */
  function toggleNav() {
    const wide = window.matchMedia("(min-width: 1024px)").matches;
    if (!wide) setDrawer(true);
    else if (chatsShown)
      panels.setChats(false); // the chat history is open: this button is its unpin
    else toggleCollapsed();
  }

  const commands: Command[] = [
    ...sections.flatMap((s) =>
      s.items.map((i) => ({
        id: i.href,
        label: i.label,
        group: s.heading ?? "Go to",
        icon: i.icon,
        keywords: "go open page",
        run: () => router.push(i.href),
      })),
    ),
    {
      id: "t-light",
      label: "Light theme",
      group: "Preferences",
      icon: <SunIcon />,
      keywords: "appearance",
      run: () => setTheme("light"),
    },
    {
      id: "t-dark",
      label: "Dark theme",
      group: "Preferences",
      icon: <MoonIcon />,
      keywords: "appearance night",
      run: () => setTheme("dark"),
    },
    {
      id: "t-system",
      label: "Match system theme",
      group: "Preferences",
      icon: <MonitorIcon />,
      keywords: "appearance auto",
      run: () => setTheme("system"),
    },
    {
      id: "d-compact",
      label: "Compact tables",
      group: "Preferences",
      icon: <SettingsIcon />,
      keywords: "density rows dense",
      run: () => setDensity("compact"),
    },
    {
      id: "d-comfort",
      label: "Comfortable tables",
      group: "Preferences",
      icon: <SettingsIcon />,
      keywords: "density rows spacious",
      run: () => setDensity("comfortable"),
    },
    {
      id: "signout",
      label: "Sign out",
      group: "Account",
      icon: <LogoutIcon />,
      keywords: "log out logout",
      run: () => signOut.current?.requestSubmit(),
    },
  ];

  return (
    <div data-role={user.role} className="flex min-h-dvh bg-canvas">
      <form ref={signOut} action={logout} className="hidden" />
      <Sidebar sections={sections} collapsed={folded} />
      {/* The chat history column (big screens). It is a full-height column like the main sidebar, so the
          top bar and the page are squeezed beside it. The chat page draws its list in here. */}
      <div
        ref={setChatSlot}
        inert={!chatsShown}
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 overflow-hidden bg-surface transition-[width] duration-300 ease-[cubic-bezier(0.2,0.7,0.2,1)] lg:block",
          chatsShown ? "w-72 border-r border-line" : "w-0",
        )}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[var(--topbar-h)] items-center gap-2 bg-surface px-2 sm:px-3">
          <button
            type="button"
            onClick={toggleNav}
            aria-label={chatsShown ? "Unpin chat list" : "Toggle navigation"}
            title={chatsShown ? "Unpin chat list" : "Toggle navigation"}
            aria-expanded={drawer || !folded}
            className="inline-flex size-9 items-center justify-center rounded-md text-xl text-subtle transition-colors hover:bg-muted hover:text-fg"
          >
            {chatsShown ? <UnpinIcon /> : <MenuIcon />}
          </button>
          <Brand className="px-1 lg:hidden" />
          <div className="ml-1 hidden min-w-0 md:block">
            <Breadcrumbs />
          </div>

          <div className="ml-auto flex items-center gap-1">
            <PreferenceMenu />
            <AccountMenu
              user={user}
              onSignOut={() => signOut.current?.requestSubmit()}
            />
          </div>
        </header>

        <main className="flex min-w-0 flex-1 flex-col">{children}</main>
      </div>

      {/* Always mounted so it can slide both ways; `inert` + `invisible` keep it out of reach while closed. */}
      <div
        inert={!drawer}
        className={cn(
          "fixed inset-0 z-40 transition-[visibility] duration-300 lg:hidden",
          drawer ? "visible" : "invisible",
        )}
      >
        <div
          className={cn(
            "absolute inset-0 bg-black/40 transition-opacity duration-300",
            drawer ? "opacity-100" : "opacity-0",
          )}
          onClick={() => setDrawer(false)}
          aria-hidden="true"
        />
        <div
          role="dialog"
          aria-label="Navigation"
          aria-modal={drawer}
          onClick={(e) =>
            (e.target as HTMLElement).closest("a") && setDrawer(false)
          }
          className={cn(
            "side-surface absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col gap-4 overflow-hidden border-r border-white/10 p-3 shadow-pop transition-transform duration-300 ease-[cubic-bezier(0.2,0.7,0.2,1)]",
            drawer ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <SideGraphics />
          <Brand onDark className="relative z-10 px-2 pt-1" />
          <div className="relative z-10">
            <NavSections sections={sections} collapsed={false} />
          </div>
        </div>
      </div>

      <CommandPalette
        open={palette}
        onClose={() => setPalette(false)}
        commands={commands}
      />
    </div>
  );
}
