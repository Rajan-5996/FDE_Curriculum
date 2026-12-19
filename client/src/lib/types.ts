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

/** The logged-in customer's own records (GET /customer/overview). */
export type Profile = {
  customer_id: string;
  name: string;
  email: string;
  city: string;
  preferred_language: string;
};

export type Order = {
  order_id: string;
  item: string;
  category: string;
  amount_inr: number;
  status: "Delivered" | "Shipped" | "Cancelled" | string;
  delivered_date: string | null;
  window_days: number;
  refundable: boolean;
  policy_note: string | null;
  /** delivered date + return window, for a delivered refundable item */
  return_by: string | null;
  return_open: boolean;
  refund_id: string | null;
};

export type Policy = {
  category: string;
  window_days: number;
  refundable: boolean;
  notes: string | null;
  manager_approval_above_inr: number;
};

export type Activity = {
  id: number;
  tool: string;
  success: boolean | null;
  created_at: string;
};

export type Refund = {
  refund_id: string;
  order_id: string;
  item: string | null;
  amount_inr: number;
  status: "Completed" | "Rejected" | "Processing" | "Pending approval" | string;
  requested_on: string;
  decided_by: string | null;
  reason: string;
};

export type Ticket = {
  id: number;
  type: "complaint" | "human_agent" | string;
  summary: string;
  priority: "normal" | "high" | string;
  created: string;
};

export type Overview = {
  profile: Profile;
  orders: Order[];
  refunds: Refund[];
  tickets: Ticket[];
  policies: Policy[];
  activity: Activity[];
};

/** Saved chat sessions (GET /chat/threads, GET /chat/threads/{id}). */
export type ThreadSummary = {
  thread_id: string;
  title: string;
  updated_at: string | null;
  waiting: boolean;
};

export type ThreadMessage = { role: "user" | "assistant"; content: string };

export type ThreadDetail = {
  thread_id: string;
  title: string;
  messages: ThreadMessage[];
  waiting: boolean;
  pending: PendingAction[];
};

/** Everything an admin sees across customers (GET /admin/overview). */
export type AdminRefund = Refund & {
  customer_id: string;
  customer_name: string;
  category: string | null;
};
export type AdminTicket = Ticket & {
  customer_id: string;
  customer_name: string;
};
export type AdminCustomer = Profile & {
  orders: number;
  refunds: number;
  tickets: number;
  spent_inr: number;
};
export type AdminActivity = Activity & { customer_id: string | null };
export type AdminOverview = {
  stats: {
    customers: number;
    orders: number;
    refunds: number;
    pending_refunds: number;
    processing_refunds: number;
    refunded_inr: number;
    tickets: number;
    high_priority_tickets: number;
  };
  refunds: AdminRefund[];
  tickets: AdminTicket[];
  customers: AdminCustomer[];
  activity: AdminActivity[];
};
