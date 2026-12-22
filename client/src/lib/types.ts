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

/** A product picture that goes with an assistant reply (taken from the tools' results). */
export type ChatImage = {
  item: string;
  image_url: string;
  order_id: string | null;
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
  images?: ChatImage[];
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

export type Vendor = {
  vendor_id: number;
  name: string;
  city: string;
  state: string;
  email: string;
  phone: string;
  since_year: number;
  specialty: string;
};

export type Review = {
  review_id: number;
  reviewer: string;
  /** 1 to 5 stars */
  rating: number;
  comment: string;
  reviewed_on: string;
};

/** A product with its vendor and people's reviews (newest first). */
export type ProductInfo = {
  item: string;
  category: string;
  image_url: string | null;
  vendor: Vendor | null;
  rating_avg: number | null;
  review_count: number;
  reviews: Review[];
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
  image_url: string | null;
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
  image_url: string | null;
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
  products: ProductInfo[];
};

/** Saved chat sessions (GET /chat/threads, GET /chat/threads/{id}). */
export type ThreadSummary = {
  thread_id: string;
  title: string;
  updated_at: string | null;
  waiting: boolean;
};

export type ThreadMessage = {
  role: "user" | "assistant";
  content: string;
  images?: ChatImage[];
};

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
  products: ProductInfo[];
};

// Lineage: how customers, orders, products, vendors and refunds connect (admin screens)
export type VendorRef = {
  vendor_id: number;
  name: string;
  city: string;
  state: string;
};
export type RefundRef = {
  refund_id: string;
  status: string;
  amount_inr: number;
  requested_on: string;
  reason: string;
  decided_by: string | null;
};
export type LineageOrder = {
  order_id: string;
  customer_id: string;
  customer_name: string;
  item: string;
  category: string;
  amount_inr: number;
  status: string;
  delivered_date: string | null;
  image_url: string | null;
  vendor: VendorRef | null;
  rating_avg: number | null;
  review_count: number;
  refund: RefundRef | null;
};
export type Totals = {
  orders: number;
  spent_inr: number;
  refunds: number;
  refunded_inr: number;
  /** share of the orders that have a refund, 0 to 1 */
  refund_rate: number;
};
export type VendorLink = VendorRef & {
  orders: number;
  spent_inr: number;
  refunds: number;
  refund_inr: number;
};
export type CustomerLink = {
  customer_id: string;
  name: string;
  city: string;
  orders: number;
  spent_inr: number;
  refunds: number;
  refund_inr: number;
};
export type ProductLink = {
  item: string;
  category: string;
  image_url: string | null;
  orders: number;
  refunds: number;
  refund_inr: number;
  rating_avg: number | null;
  review_count: number;
};
export type Address = {
  address_id: number;
  label: string;
  recipient: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postal_code: string;
  is_default: boolean;
};
export type CustomerLineage = {
  customer: {
    customer_id: string;
    name: string;
    email: string;
    city: string;
    preferred_language: string;
  };
  totals: Totals;
  addresses: Address[];
  orders: LineageOrder[];
  tickets: (Ticket & { type: string })[];
  vendors: VendorLink[];
};
export type AdminVendor = Vendor & {
  products: number;
  customers: number;
  totals: Totals;
  rating_avg: number | null;
  review_count: number;
};
export type VendorLineage = {
  vendor: AdminVendor;
  products: ProductLink[];
  customers: CustomerLink[];
  orders: LineageOrder[];
};
