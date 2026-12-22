"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { ChatIcon, PlusIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { panels, useChatSlot, useChatsOpen } from "@/lib/panels";
import type { ThreadSummary } from "@/lib/types";

type Item = ThreadSummary & { ago: string };

function SessionLink({ t, active }: { t: Item; active: boolean }) {
  return (
    <Link
      href={`/chat/${t.thread_id}`}
      aria-current={active ? "page" : undefined}
      className={cn(
        "block rounded-md px-3 py-2.5 transition-colors",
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

/** Header (new chat icon) and the list of sessions. Shown docked on big screens, as an overlay on small ones. */
function PanelBody({
  threads,
  activeId,
}: {
  threads: Item[];
  activeId: string | null;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[var(--topbar-h)] shrink-0 items-center justify-between gap-2 border-b border-line px-3">
        <p className="px-1 text-sm font-semibold tracking-tight">Chats</p>
        <div className="flex gap-1">
          <Link
            href="/chat"
            aria-label="New chat"
            title="New chat"
            className="inline-flex size-8 items-center justify-center rounded-md bg-accent text-lg text-accent-fg transition-colors hover:bg-accent-strong"
          >
            <PlusIcon />
          </Link>
        </div>
      </div>
      <div className="scroll-soft flex-1 overflow-y-auto p-2">
        {threads.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-pretty text-subtle">
            Your conversations will be saved here.
          </p>
        ) : (
          <ul className="space-y-1">
            {threads.map((t) => (
              <li key={t.thread_id}>
                <SessionLink t={t} active={t.thread_id === activeId} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/**
 * The secondary sidebar: every saved chat session. Fully closable, no rail left behind.
 * - Big screens (lg and up): a full-height column beside the main sidebar (drawn in the app frame), which
 *   squeezes the top bar and the conversation together.
 * - Small screens: an overlay that slides over the conversation and the top bar; picking a chat closes it.
 * Opened by the "Chats" button over the chat, or by the Assistant option in the main sidebar.

 */
export function ChatSessions({ threads }: { threads: Item[] }) {
  const pathname = usePathname();
  const open = useChatsOpen();
  const slot = useChatSlot();
  const activeId = pathname.startsWith("/chat/")
    ? pathname.split("/")[2]
    : null;

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) =>
      e.key === "Escape" && panels.setChats(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);

  return (
    <>
      {/* big screens: the app frame's full-height column, so the top bar is squeezed too */}
      {slot &&
        createPortal(
          <div className="h-full w-72">
            <PanelBody threads={threads} activeId={activeId} />
          </div>,
          slot,
        )}

      <button
        type="button"
        onClick={() => panels.setChats(true)}
        aria-expanded={open}
        className={cn(
          "absolute top-3 left-3 z-10 inline-flex h-9 items-center gap-2 rounded-md border border-line-strong bg-surface px-3 text-[0.8125rem] font-medium text-subtle shadow-card transition-colors hover:bg-muted hover:text-fg",
          open && "lg:hidden",
        )}
      >
        <ChatIcon className="text-base" /> Chats
        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[0.6875rem] text-faint tabular-nums">
          {threads.length}
        </span>
      </button>

      {/* small screens: overlay, always mounted so it can slide both ways */}
      <div
        inert={!open}
        onClick={(e) =>
          (e.target as HTMLElement).closest("a") && panels.setChats(false)
        }
        className={cn(
          "fixed inset-0 z-40 transition-[visibility] duration-300 lg:hidden",
          open ? "visible" : "invisible",
        )}
      >
        <div
          aria-hidden="true"
          onClick={() => panels.setChats(false)}
          className={cn(
            "absolute inset-0 bg-black/30 transition-opacity duration-300",
            open ? "opacity-100" : "opacity-0",
          )}
        />
        <aside
          aria-label="Chat sessions"
          className={cn(
            "absolute inset-y-0 left-0 w-80 max-w-[88%] border-r border-line bg-surface shadow-pop transition-transform duration-300 ease-[cubic-bezier(0.2,0.7,0.2,1)]",
            open ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <PanelBody threads={threads} activeId={activeId} />
        </aside>
      </div>
    </>
  );
}
