"use server";

import { backend, errorDetail } from "@/lib/backend";
import { requireSession } from "@/lib/session";
import type { ActionResult, ChatResponse } from "@/lib/types";

/** One chat turn. Only a customer talks to the agent; the API answers 403 to an admin, and this checks first. */
export async function sendMessage(input: {
  message: string;
  threadId?: string;
}): Promise<ActionResult<ChatResponse>> {
  const user = await requireSession();
  if (user.role !== "user")
    return {
      ok: false,
      code: "forbidden",
      error: "Only customers can chat with the assistant.",
    };

  const message = input.message.trim();
  if (!message)
    return { ok: false, code: "failed", error: "Type a message first." };

  try {
    const res = await backend("/chat", {
      method: "POST",
      timeoutMs: 190_000,
      body: {
        message,
        ...(input.threadId ? { thread_id: input.threadId } : {}),
      },
    });
    if (res.ok) return { ok: true, data: await res.json() };
    const detail = await errorDetail(res);
    if (res.status === 401)
      return {
        ok: false,
        code: "unauthorized",
        error: "Your session has ended. Please log in again.",
      };
    if (res.status === 409 || res.status === 429)
      return {
        ok: false,
        code: "busy",
        error: detail ?? "The assistant is still working on your last message.",
      };
    if (res.status === 503)
      return {
        ok: false,
        code: "failed",
        error: "The assistant isn't ready yet. Try again in a moment.",
      };
    if (res.status === 504)
      return {
        ok: false,
        code: "failed",
        error: "That took too long. Please try again.",
      };
    return {
      ok: false,
      code: "failed",
      error: detail ?? "The assistant couldn't answer. Please try again.",
    };
  } catch {
    return {
      ok: false,
      code: "failed",
      error: "We can't reach the assistant right now. Please try again.",
    };
  }
}
