"use client";

import { useState } from "react";
import { BoxIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

/**
 * A product picture. Falls back to a plain box icon when the catalogue has no picture, or the link
 * fails to load. `size` is "sm" for table rows and "lg" for the large picture in a detail panel.
 */
export function ProductThumb({
  src,
  name,
  size = "sm",
  className,
}: {
  src: string | null | undefined;
  name: string;
  size?: "sm" | "lg";
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const box =
    size === "lg" ? "h-48 w-full rounded-lg" : "size-10 shrink-0 rounded-md";
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center overflow-hidden border border-line bg-muted text-subtle",
        box,
        className,
      )}
    >
      {src && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote catalogue pictures; no resizing needed
        <img
          src={src}
          alt={size === "lg" ? name : ""}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={cn(
            "size-full",
            size === "lg" ? "object-contain p-2" : "object-cover",
          )}
        />
      ) : (
        <BoxIcon className={size === "lg" ? "text-4xl" : "text-lg"} />
      )}
    </span>
  );
}
