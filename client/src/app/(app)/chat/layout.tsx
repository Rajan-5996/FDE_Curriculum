import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { ChatSessions } from "@/features/customer/chat-sessions";
import { Skeleton } from "@/components/ui/skeleton";
import { getThreads } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { CHATS_COOKIE } from "@/lib/sidebar";

/** Chat screens share one frame: the saved sessions on the left, the conversation filling the rest. */
export default function ChatLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-[calc(100dvh-7rem)] min-h-0 flex-col md:flex-row lg:h-[calc(100dvh-4rem)]">
      <Suspense
        fallback={<Skeleton className="hidden w-72 rounded-none md:block" />}
      >
        <Sessions />
      </Suspense>
      <div className="min-h-0 min-w-0 flex-1">{children}</div>
    </div>
  );
}

async function Sessions() {
  await requireRole("user");
  const [threads, jar] = await Promise.all([getThreads(), cookies()]);
  return (
    <ChatSessions
      threads={threads}
      defaultCollapsed={jar.get(CHATS_COOKIE)?.value === "collapsed"}
    />
  );
}
