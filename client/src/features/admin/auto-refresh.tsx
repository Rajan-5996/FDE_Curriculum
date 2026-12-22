"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { RefreshIcon } from "@/components/ui/icons";

/** Re-reads the queue every 30 seconds (while the tab is visible) and on demand. */
export function AutoRefresh({ everyMs = 30_000 }: { everyMs?: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        start(() => router.refresh());
        setTick((t) => t + 1);
      }
    }, everyMs);
    return () => clearInterval(id);
  }, [router, everyMs]);

  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={() => start(() => router.refresh())}
      loading={pending}
    >
      {!pending && <RefreshIcon />} Refresh
    </Button>
  );
}
