"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CrossIcon } from "@/components/ui/icons";

/**
 * A side panel for the details of one row. Built on the native <dialog>, so Escape, focus trapping and
 * the backdrop come from the browser. Clicking the backdrop closes it.
 */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className="drawer fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[30rem] border-l border-line bg-surface p-0 text-fg shadow-pop backdrop:bg-black/40"
    >
      <div className="flex h-full flex-col">
        <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold tracking-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="truncate text-xs text-subtle">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-lg text-subtle transition-colors hover:bg-muted hover:text-fg"
          >
            <CrossIcon />
          </button>
        </header>
        <div className="scroll-soft min-h-0 flex-1 overflow-y-auto px-5 py-5">
          {children}
        </div>
        {footer && (
          <footer className="flex flex-wrap gap-2 border-t border-line bg-muted/40 px-5 py-3">
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  );
}
