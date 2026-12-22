"use client";

import { useSyncExternalStore } from "react";

/**
 * Browser-side preferences (theme, density), kept in localStorage and mirrored onto <html> as
 * data-theme / data-density, which the CSS tokens already read. The inline script in app/layout.tsx
 * applies them before first paint, so a reload never flashes the wrong theme.
 */
export type Theme = "system" | "light" | "dark";
export type Density = "comfortable" | "compact";

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
};

function read<T extends string>(key: string, fallback: T): T {
  try {
    return (localStorage.getItem(key) as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}

function apply(key: string, value: string) {
  const root = document.documentElement;
  if (key === "theme") {
    if (value === "system") delete root.dataset.theme;
    else root.dataset.theme = value;
  } else root.dataset[key] = value;
}

function usePref<T extends string>(key: string, fallback: T) {
  const value = useSyncExternalStore(
    subscribe,
    () => read(key, fallback),
    () => fallback,
  );
  const set = (next: T) => {
    try {
      localStorage.setItem(key, next);
    } catch {}
    apply(key, next);
    listeners.forEach((fn) => fn());
  };
  return [value, set] as const;
}

export const useTheme = () => usePref<Theme>("theme", "system");
export const useDensity = () => usePref<Density>("density", "comfortable");
