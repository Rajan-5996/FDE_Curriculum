import type { ReactNode } from "react";

export type NavItem = { href: string; label: string; icon: ReactNode };
export type NavSection = { heading?: string; items: NavItem[] };
