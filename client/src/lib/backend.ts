import "server-only";
import { cookies } from "next/headers";
import { API_BASE, COOKIE_NAME } from "@/lib/config";
import { sessionCookieFrom } from "@/lib/session-cookie";

type Options = { method?: "GET" | "POST"; body?: unknown; timeoutMs?: number };

/**
 * Call the API from the Next.js server, forwarding the visitor's session cookie.
 *
 * If the API answers with a new session cookie (login, or an expired access token that was refreshed),
 * it is passed on to the browser. That can only happen in a Server Action or Route Handler; while a
 * page renders, cookies are read-only, so there the proxy has already done the refresh.
 */
export async function backend(
  path: string,
  { method = "GET", body, timeoutMs = 15_000 }: Options = {},
) {
  const jar = await cookies();
  const sealed = jar.get(COOKIE_NAME)?.value;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    cache: "no-store",
    headers: {
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(sealed ? { cookie: `${COOKIE_NAME}=${sealed}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });

  const fresh = sessionCookieFrom(res);
  if (fresh) {
    try {
      if (fresh.clear) jar.delete(COOKIE_NAME);
      else
        jar.set(COOKIE_NAME, fresh.value, {
          maxAge: fresh.maxAge,
          path: fresh.path,
          httpOnly: fresh.httpOnly,
          secure: fresh.secure,
          sameSite: fresh.sameSite,
        });
    } catch {
      // read-only cookies while rendering a page; see above
    }
  }
  return res;
}

/** The `detail` message the API puts in an error body, if any. */
export async function errorDetail(res: Response): Promise<string | undefined> {
  try {
    const body = await res.json();
    return typeof body?.detail === "string" ? body.detail : undefined;
  } catch {
    return undefined;
  }
}
