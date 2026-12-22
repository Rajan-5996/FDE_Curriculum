"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";

const CloseContext = createContext<() => void>(() => {});

/**
 * A dropdown menu: a trigger button and a floating panel. Closes on outside click, Escape, or when an
 * item is chosen. `trigger` receives the open state so it can show a pressed look.
 */
export function Menu({
  label,
  trigger,
  align = "right",
  className,
  children,
}: {
  label: string;
  trigger: (open: boolean) => ReactNode;
  align?: "left" | "right";
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center rounded-md transition-colors hover:bg-muted aria-expanded:bg-muted"
      >
        {trigger(open)}
      </button>
      {open && (
        <div
          role="menu"
          className={cn(
            "fade-in absolute top-full z-50 mt-1.5 min-w-60 rounded-lg border border-line bg-raised p-1 shadow-pop",
            align === "right" ? "right-0" : "left-0",
            className,
          )}
        >
          <CloseContext.Provider value={() => setOpen(false)}>
            {children}
          </CloseContext.Provider>
        </div>
      )}
    </div>
  );
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return (
    <p className="px-2.5 pt-2 pb-1 text-[0.6875rem] font-medium tracking-wide text-faint uppercase">
      {children}
    </p>
  );
}

export const MenuSeparator = () => (
  <div role="separator" className="my-1 h-px bg-line" />
);

/** One choice. `checked` marks the current value of a radio-style group. */
export function MenuItem({
  icon,
  checked,
  danger,
  keepOpen,
  onSelect,
  children,
}: {
  icon?: ReactNode;
  checked?: boolean;
  danger?: boolean;
  keepOpen?: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  const close = useContext(CloseContext);
  return (
    <button
      type="button"
      role={checked === undefined ? "menuitem" : "menuitemradio"}
      aria-checked={checked}
      onClick={() => {
        onSelect();
        if (!keepOpen) close();
      }}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-muted",
        danger && "text-danger",
      )}
    >
      {icon && <span className="text-base text-subtle">{icon}</span>}
      <span className="flex-1">{children}</span>
      {checked && (
        <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
      )}
    </button>
  );
}
