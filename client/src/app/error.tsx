"use client";

import { Button } from "@/components/ui/button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-6">
      <div className="max-w-sm space-y-4 text-center">
        <h1 className="text-xl font-semibold tracking-tight">
          Something went wrong
        </h1>
        <p className="text-sm text-pretty text-subtle">
          We couldn&apos;t load this page. This is usually temporary.
        </p>
        <Button onClick={reset}>Try again</Button>
      </div>
    </main>
  );
}
