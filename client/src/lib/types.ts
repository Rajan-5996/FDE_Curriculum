/** Shapes the backend returns (see server/src/module_10/api). */

export type Role = "admin" | "user";

export type SessionUser = {
  userId: number;
  username: string;
  role: Role;
  /** null for an admin */
  customerId: string | null;
};

export type PendingAction = {
  tool: string;
  args: Record<string, unknown>;
  description: string;
  /** the role that has to decide this call */
  approver: string;
};

export type ChatResponse = {
  thread_id: string;
  reply: string;
  intent: string;
  status: string;
  order_id: string | null;
  ticket_id: string | null;
  amount_inr: number | null;
  pending_approval: PendingAction[];
};

export type PendingItem = {
  customer_id: string;
  thread_id: string;
  waiting_since: string | null;
  /** true when the caller's role is the one that decides every call in this item */
  can_decide: boolean;
  pending: PendingAction[];
};

export type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: string;
      code: "unauthorized" | "forbidden" | "busy" | "failed";
    };
