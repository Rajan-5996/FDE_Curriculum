"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { SearchIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

export type Command = {
  id: string;
  label: string;
  group: string;
  icon?: ReactNode;
  /** extra words that should also match, e.g. "dark mode" for the theme command */
  keywords?: string;
  run: () => void;
};

/**
 * Ctrl/⌘+K: jump to any page or change a preference without leaving the keyboard.
 * Native <dialog> again, so focus trapping and Escape are the browser's.
 */
export function CommandPalette({
  open,
  onClose,
  commands,
}: {
  open: boolean;
  onClose: () => void;
  commands: Command[];
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  const q = query.trim().toLowerCase();
  const shown = commands.filter(
    (c) =>
      !q ||
      `${c.label} ${c.group} ${c.keywords ?? ""}`.toLowerCase().includes(q),
  );
  const active = Math.min(cursor, Math.max(0, shown.length - 1));

  function choose(c: Command) {
    onClose();
    c.run();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor(Math.min(active + 1, shown.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor(Math.max(active - 1, 0));
    } else if (e.key === "Enter" && shown[active]) {
      e.preventDefault();
      choose(shown[active]);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={() => {
        setQuery("");
        setCursor(0);
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label="Command palette"
      className="fixed top-[14vh] left-1/2 m-0 w-[min(34rem,calc(100vw-2rem))] max-w-none -translate-x-1/2 overflow-hidden rounded-xl border border-line bg-raised p-0 text-fg shadow-pop backdrop:bg-black/40"
    >
      <div className="flex items-center gap-2.5 border-b border-line px-4">
        <SearchIcon className="text-lg text-faint" />
        <input
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setCursor(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Search pages and settings…"
          aria-label="Search pages and settings"
          className="h-12 w-full bg-transparent text-[0.9375rem] outline-none placeholder:text-faint"
        />
        <kbd className="rounded border border-line px-1.5 py-0.5 text-[0.6875rem] text-faint">
          Esc
        </kbd>
      </div>
      <ul role="listbox" className="scroll-soft max-h-80 overflow-y-auto p-1.5">
        {shown.length === 0 && (
          <li className="px-3 py-6 text-center text-sm text-subtle">
            Nothing matches “{query}”.
          </li>
        )}
        {shown.map((c, i) => {
          const heading = c.group !== shown[i - 1]?.group ? c.group : null;
          return (
            <li key={c.id} role="presentation">
              {heading && (
                <p className="px-2.5 pt-2 pb-1 text-[0.6875rem] font-medium tracking-wide text-faint uppercase">
                  {heading}
                </p>
              )}
              <button
                type="button"
                role="option"
                aria-selected={i === active}
                onMouseMove={() => setCursor(i)}
                onClick={() => choose(c)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm",
                  i === active && "bg-accent/10 text-accent-strong",
                )}
              >
                <span className="text-lg text-subtle">{c.icon}</span>
                {c.label}
              </button>
            </li>
          );
        })}
      </ul>
    </dialog>
  );
}
