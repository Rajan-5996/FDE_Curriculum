import type { Metadata } from "next";
import { Suspense } from "react";
import { ChatPanel } from "@/features/customer/chat-panel";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Assistant · Refund Desk" };

export default function NewChatPage() {
  return (
    <Suspense>
      <NewChat />
    </Suspense>
  );
}

async function NewChat() {
  const user = await requireSession();
  return <ChatPanel key="new" mode={user.role} />;
}
