"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  ChatIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  PlusIcon,
} from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { at } from "@/lib/motion";
import { CHATS_COOKIE } from "@/lib/sidebar";
import type { ThreadSummary } from "@/lib/types";

type Item = ThreadSummary & { ago: string };

function SessionLink({ t, active }: { t: Item; active: boolean }) {
  return (
    <Link
      href={`/chat/${t.thread_id}`}
      aria-current={active ? "page" : undefined}
      className={cn(
        "block rounded-xl px-3 py-2.5 transition-colors",
        active ? "bg-accent/12" : "hover:bg-muted",
      )}
    >
      <span className="flex items-center gap-2">
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-sm",
            active ? "font-medium text-accent-strong" : "text-fg",
          )}
        >
          {t.title}
        </span>
        {t.waiting && (
          <span
            title="Waiting for a decision"
            className="size-2 shrink-0 rounded-full bg-warning"
          />
        )}
      </span>
      <span className="text-xs text-faint">{t.ago}</span>
    </Link>
  );
}

/**
 * The secondary sidebar: every saved chat session. Folds down to a thin rail (state kept in a cookie).
 * On small screens it becomes a "Chat history" drawer above the conversation.
 */
export function ChatSessions({
  threads,
  defaultCollapsed = false,
}: {
  threads: Item[];
  defaultCollapsed?: boolean;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const activeId = pathname.startsWith("/chat/")
    ? pathname.split("/")[2]
    : null;

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${CHATS_COOKIE}=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  }

  const list =
    threads.length === 0 ? (
      <p className="px-3 py-6 text-center text-sm text-pretty text-subtle">
        Your conversations will be saved here.
      </p>
    ) : (
      <ul className="space-y-1">
        {threads.map((t, i) => (
          <li key={t.thread_id} className="reveal" style={at(i)}>
            <SessionLink t={t} active={t.thread_id === activeId} />
          </li>
        ))}
      </ul>
    );

  return (
    <>
      <aside
        aria-label="Chat sessions"
        data-collapsed={collapsed}
        className={cn(
          "hidden shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-300 ease-[cubic-bezier(0.2,0.7,0.2,1)] md:flex",
          collapsed ? "w-14" : "w-72",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-2 p-3",
            collapsed ? "flex-col" : "justify-between",
          )}
        >
          {!collapsed && (
            <p className="px-1 text-sm font-semibold tracking-tight">Chats</p>
          )}
          <div className={cn("flex gap-1", collapsed && "flex-col")}>
            <Link
              href="/chat"
              aria-label="New chat"
              title="New chat"
              className="inline-flex size-9 items-center justify-center rounded-xl bg-accent text-lg text-accent-fg shadow-sm transition-colors hover:bg-accent-strong"
            >
              <PlusIcon />
            </Link>
            <button
              type="button"
              onClick={toggle}
              aria-expanded={!collapsed}
              aria-label={collapsed ? "Expand chat list" : "Collapse chat list"}
              title={collapsed ? "Expand chat list" : "Collapse chat list"}
              className="inline-flex size-9 items-center justify-center rounded-xl text-lg text-subtle transition-colors hover:bg-muted hover:text-fg"
            >
              {collapsed ? <ChevronsRightIcon /> : <ChevronsLeftIcon />}
            </button>
          </div>
        </div>
        {collapsed ? (
          <div className="flex flex-1 flex-col items-center gap-1 py-1 text-lg text-faint">
            <ChatIcon />
            <span className="text-xs tabular-nums">{threads.length}</span>
          </div>
        ) : (
          <div className="scroll-soft flex-1 overflow-y-auto px-2 pb-3">
            {list}
          </div>
        )}
      </aside>

      <details className="group shrink-0 border-b border-line bg-surface md:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium">
          <span>Chat history ({threads.length})</span>
          <Link
            href="/chat"
            className="inline-flex items-center gap-1 text-[13px] text-accent-strong"
          >
            <PlusIcon /> New chat
          </Link>
        </summary>
        <div className="scroll-soft max-h-64 overflow-y-auto px-2 pb-3">
          {list}
        </div>
      </details>
    </>
  );
}
