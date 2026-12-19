import "server-only";
import { backend } from "@/lib/backend";
import { waitingFor } from "@/lib/format";
import type { PendingItem } from "@/lib/types";

/** A waiting item plus how long it has waited, as text ("3 minutes ago"), worked out here once per request. */
export type PendingView = PendingItem & { waiting: string };

/**
 * Conversations waiting for a decision. The API scopes this by the login: a customer gets their own,
 * an admin gets everyone's that need an admin.
 */
export async function getPending(): Promise<PendingView[]> {
  const res = await backend("/approvals");
  if (!res.ok) throw new Error(`The API answered ${res.status} for /approvals`);
  const items: PendingItem[] = await res.json();
  const now = Date.now();
  return items.map((item) => ({
    ...item,
    waiting: waitingFor(item.waiting_since, now),
  }));
}
