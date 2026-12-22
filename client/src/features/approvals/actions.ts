"use server";

import { backend, errorDetail } from "@/lib/backend";
import { requireSession } from "@/lib/session";
import type { ActionResult, ChatResponse } from "@/lib/types";

type Decision = {
  threadId: string;
  decision: "approve" | "reject";
  message?: string;
  /** an admin names the customer; a customer's own id comes from their login */
  customerId?: string;
};

/**
 * Approve or reject a paused request. The API decides who may do what (refunds: an admin; tickets: the
 * customer who owns the conversation) and answers 403 otherwise, so this only needs a valid login.
 */
export async function decide(
  input: Decision,
): Promise<ActionResult<ChatResponse>> {
  await requireSession();
  try {
    const res = await backend("/approvals", {
      method: "POST",
      timeoutMs: 190_000,
      body: {
        thread_id: input.threadId,
        decision: input.decision,
        message: input.message?.trim() || "",
        ...(input.customerId ? { customer_id: input.customerId } : {}),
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
    if (res.status === 403)
      return {
        ok: false,
        code: "forbidden",
        error: detail ?? "You can't decide this request.",
      };
    if (res.status === 409)
      return {
        ok: false,
        code: "busy",
        error: detail ?? "This request was already decided.",
      };
    return {
      ok: false,
      code: "failed",
      error: detail ?? "We couldn't record that decision. Please try again.",
    };
  } catch {
    return {
      ok: false,
      code: "failed",
      error: "We can't reach the service right now. Please try again.",
    };
  }
}
