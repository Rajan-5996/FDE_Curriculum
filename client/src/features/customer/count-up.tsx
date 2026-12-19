"use client";

import { useLayoutEffect, useRef } from "react";
import { formatInr } from "@/lib/format";

/**
 * A number that counts up once when it appears. It renders the real value first (so the server HTML and
 * anyone with reduced motion see the right number), then animates the text directly: no re-renders.
 */
export function CountUp({
  value,
  kind = "number",
}: {
  value: number;
  kind?: "number" | "inr";
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const show = (n: number) =>
      (el.textContent = kind === "inr" ? formatInr(n) : String(Math.round(n)));
    const start = performance.now();
    const duration = 800;
    let raf = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      show(value * (1 - Math.pow(1 - t, 3))); // ease-out
      if (t < 1) raf = requestAnimationFrame(tick);
    });
    show(0);
    return () => cancelAnimationFrame(raf);
  }, [value, kind]);
  return (
    <span ref={ref}>{kind === "inr" ? formatInr(value) : String(value)}</span>
  );
}
