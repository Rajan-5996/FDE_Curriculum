import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { backend } from "@/lib/backend";
import type { Role, SessionUser } from "@/lib/types";

/**
 * The logged-in user, asked of the API on every request: a cookie being present proves nothing, because
 * only the API can decrypt and check it. Returns null when there is no valid login. Cached for one render
 * so a page and its layout share a single call.
 */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const res = await backend("/auth/me");
  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new Error(`The API answered ${res.status} for /auth/me`);
  const me = await res.json();
  return {
    userId: me.user_id,
    username: me.username,
    role: me.role,
    customerId: me.customer_id ?? null,
  };
});

/** For pages, layouts and actions that need a login: anyone else goes to the login page. */
export async function requireSession(): Promise<SessionUser> {
  const user = await getSession();
  if (!user) redirect("/login");
  return user;
}

/** Same, and the login must have this role. A logged-in user with the wrong role goes back to their own dashboard. */
export async function requireRole(role: Role): Promise<SessionUser> {
  const user = await requireSession();
  if (user.role !== role) redirect("/dashboard");
  return user;
}
