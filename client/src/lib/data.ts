import "server-only";
import { backend } from "@/lib/backend";
import { waitingFor } from "@/lib/format";
import type {
  Activity,
  AdminActivity,
  AdminVendor,
  CustomerLineage,
  VendorLineage,
  AdminOverview,
  Overview,
  PendingItem,
  ThreadDetail,
  ThreadSummary,
} from "@/lib/types";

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

/** The customer's own profile, orders, refunds and tickets. The API reads the customer from the login. */
export type OverviewView = Omit<Overview, "activity"> & {
  activity: (Activity & { ago: string })[];
};

export async function getOverview(): Promise<OverviewView> {
  const res = await backend("/customer/overview");
  if (!res.ok)
    throw new Error(`The API answered ${res.status} for /customer/overview`);
  const data: Overview = await res.json();
  const now = Date.now();
  return {
    ...data,
    // an API that has not been restarted since products were added sends none; show no ratings, not an error
    products: data.products ?? [],
    activity: data.activity.map((a) => ({
      ...a,
      ago: waitingFor(a.created_at, now),
    })),
  };
}

/** The customer's saved chat sessions, newest first, with how long ago each was active. */
export async function getThreads(): Promise<
  (ThreadSummary & { ago: string })[]
> {
  const res = await backend("/chat/threads");
  if (!res.ok) {
    // The sidebar is a convenience: if the agent is still starting up, show an empty list, not an error page.
    if (res.status === 503) return [];
    throw new Error(`The API answered ${res.status} for /chat/threads`);
  }
  const items: ThreadSummary[] = await res.json();
  const now = Date.now();
  return items.map((t) => ({ ...t, ago: waitingFor(t.updated_at, now) }));
}

/** One saved chat with its messages, or null when it doesn't exist (or isn't this customer's). */
export async function getThread(id: string): Promise<ThreadDetail | null> {
  const res = await backend(`/chat/threads/${encodeURIComponent(id)}`);
  if (res.status === 404 || res.status === 422) return null;
  if (!res.ok)
    throw new Error(`The API answered ${res.status} for /chat/threads/${id}`);
  return res.json();
}

export type AdminOverviewView = Omit<AdminOverview, "activity"> & {
  activity: (AdminActivity & { ago: string })[];
};

/** Every customer's refunds, tickets and recent assistant activity. Admin logins only; the API enforces it. */
export async function getAdminOverview(): Promise<AdminOverviewView> {
  const res = await backend("/admin/overview");
  if (!res.ok)
    throw new Error(`The API answered ${res.status} for /admin/overview`);
  const data: AdminOverview = await res.json();
  const now = Date.now();
  return {
    ...data,
    // an API that has not been restarted since products were added sends none; show no ratings, not an error
    products: data.products ?? [],
    activity: data.activity.map((a) => ({
      ...a,
      ago: waitingFor(a.created_at, now),
    })),
  };
}

/** One customer with their orders, products, vendors, refunds and tickets; null when there is no such customer. */
export async function getCustomerLineage(
  id: string,
): Promise<CustomerLineage | null> {
  const res = await backend(`/admin/customers/${encodeURIComponent(id)}`);
  if (res.status === 404 || res.status === 422) return null;
  if (!res.ok)
    throw new Error(
      `The API answered ${res.status} for /admin/customers/${id}`,
    );
  return res.json();
}

/** Every vendor with its sales and refund figures. */
export async function getVendors(): Promise<AdminVendor[]> {
  const res = await backend("/admin/vendors");
  if (!res.ok)
    throw new Error(`The API answered ${res.status} for /admin/vendors`);
  return res.json();
}

/** One vendor with its products, the customers who bought them, and the orders and refunds; null when unknown. */
export async function getVendorLineage(
  id: string,
): Promise<VendorLineage | null> {
  const res = await backend(`/admin/vendors/${encodeURIComponent(id)}`);
  if (res.status === 404 || res.status === 422) return null;
  if (!res.ok)
    throw new Error(`The API answered ${res.status} for /admin/vendors/${id}`);
  return res.json();
}
