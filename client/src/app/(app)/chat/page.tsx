import type { Metadata } from "next";
import { Suspense } from "react";
import { ChatPanel } from "@/features/customer/chat-panel";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Assistant · Refund Desk" };

export default function NewChatPage() {
  return (
    <Suspense>
      <NewChat />
    </Suspense>
  );
}

async function NewChat() {
  await requireRole("user");
  return <ChatPanel key="new" />;
}
