import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { API_BASE, COOKIE_NAME } from "@/lib/config";
import { sessionCookieFrom } from "@/lib/session-cookie";

/**
 * The front door. For the dashboard and the login page it:
 *  - sends a visitor with no valid login to /login (and drops a cookie the API rejects);
 *  - sends a logged-in visitor away from /login to the dashboard;
 *  - passes on a refreshed session cookie, so an expired access token never logs someone out
 *    while their 7-day session is still alive.
 *
 * This is only the fast path. Pages and Server Actions check the session again (lib/session.ts), because
 * a proxy is not a safe place to be the only line of defence.
 */

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Next needs an absolute URL here, built from the request's own. Behind nginx that carries the host and
  // port the visitor used, as long as nginx forwards the Host header with its port.
  const redirect = (to: string, search = "") => {
    const url = request.nextUrl.clone();
    url.pathname = to;
    url.search = search;
    return NextResponse.redirect(url);
  };
  if (pathname === "/") return redirect("/dashboard");

  const onLogin = pathname === "/login";
  const sealed = request.cookies.get(COOKIE_NAME)?.value;
  const toLogin = (reason?: string) =>
    redirect("/login", reason ? `?e=${reason}` : "");

  if (!sealed) return onLogin ? NextResponse.next() : toLogin();

  let me: Response;
  try {
    me = await fetch(`${API_BASE}/auth/me`, {
      headers: { cookie: `${COOKIE_NAME}=${sealed}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    return onLogin ? NextResponse.next() : toLogin("unavailable");
  }

  if (me.status === 401 || me.status === 403) {
    const response = onLogin ? NextResponse.next() : toLogin();
    response.cookies.delete(COOKIE_NAME);
    return response;
  }
  if (!me.ok) return onLogin ? NextResponse.next() : toLogin("unavailable");

  if (onLogin) return redirect("/dashboard");

  // Logged in. If the API refreshed the session, the page being rendered must see the new cookie too.
  const fresh = sessionCookieFrom(me);
  if (!fresh || fresh.clear) return NextResponse.next();

  const headers = new Headers(request.headers);
  headers.set(
    "cookie",
    [
      ...request.cookies
        .getAll()
        .filter((c) => c.name !== COOKIE_NAME)
        .map((c) => `${c.name}=${c.value}`),
      `${COOKIE_NAME}=${fresh.value}`,
    ].join("; "),
  );
  const response = NextResponse.next({ request: { headers } });
  response.cookies.set(COOKIE_NAME, fresh.value, {
    maxAge: fresh.maxAge,
    path: fresh.path,
    httpOnly: fresh.httpOnly,
    secure: fresh.secure,
    sameSite: fresh.sameSite,
  });
  return response;
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/dashboard/:path*",
    "/chat/:path*",
    "/orders/:path*",
    "/refunds/:path*",
    "/tickets/:path*",
    "/admin/:path*",
  ],
};
