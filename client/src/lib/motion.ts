import type { CSSProperties } from "react";

/** Stagger position for the `.reveal` / `.grow-x` classes: `style={at(i)}`. Capped so long lists don't wait. */
export const at = (i: number): CSSProperties =>
  ({ "--i": Math.min(i, 12) }) as CSSProperties;
