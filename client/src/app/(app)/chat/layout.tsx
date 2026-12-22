import { Suspense, type ReactNode } from "react";
import { ChatSessions } from "@/features/customer/chat-sessions";
import { getThreads } from "@/lib/data";
import { requireSession } from "@/lib/session";

/**
 * Chat screens fill the page under the top bar. The saved sessions are a column beside the
 * conversation on big screens and an overlay on small ones (closed until the Assistant option or the
 * Chats button opens it).
 */
export default function ChatLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex h-[calc(100dvh-var(--topbar-h))] min-h-0 overflow-hidden">
      <Suspense>
        <Sessions />
      </Suspense>
      <div className="h-full min-h-0 min-w-0 flex-1">{children}</div>
    </div>
  );
}

async function Sessions() {
  await requireSession();
  return <ChatSessions threads={await getThreads()} />;
}
