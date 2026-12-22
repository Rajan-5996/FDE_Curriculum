import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChatPanel } from "@/features/customer/chat-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { getThread } from "@/lib/data";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Chat · Refund Desk" };

export default function ThreadPage({
  params,
}: {
  params: Promise<{ threadId: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-[60%] rounded-card" />}>
      <Thread params={params} />
    </Suspense>
  );
}

async function Thread({ params }: { params: Promise<{ threadId: string }> }) {
  const user = await requireSession();
  const { threadId } = await params;
  const thread = await getThread(threadId);
  if (!thread) notFound();
  return (
    <ChatPanel
      key={thread.thread_id}
      threadId={thread.thread_id}
      title={thread.title}
      initialMessages={thread.messages}
      initialPending={thread.pending.length ? thread.pending : null}
      mode={user.role}
    />
  );
}
