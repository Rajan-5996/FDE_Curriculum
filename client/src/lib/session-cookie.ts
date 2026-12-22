import { COOKIE_NAME } from "@/lib/config";

export type SessionCookie = {
  value: string;
  maxAge?: number;
  path: string;
  httpOnly: boolean;
  secure: boolean;
  sameSite?: "lax" | "strict" | "none";
  /** the backend is deleting the cookie (logout) */
  clear: boolean;
};

/** Read the `_ras` Set-Cookie out of a backend response, if it sent one. */
export function sessionCookieFrom(res: Response): SessionCookie | null {
  const raw = res.headers
    .getSetCookie()
    .find((c) => c.startsWith(`${COOKIE_NAME}=`));
  if (!raw) return null;

  const [pair, ...attributes] = raw.split(";").map((part) => part.trim());
  const value = pair.slice(COOKIE_NAME.length + 1);
  const cookie: SessionCookie = {
    value,
    path: "/",
    httpOnly: false,
    secure: false,
    clear: false,
  };

  for (const attribute of attributes) {
    const [key, ...rest] = attribute.split("=");
    const setting = rest.join("=");
    switch (key.toLowerCase()) {
      case "max-age":
        cookie.maxAge = Number.parseInt(setting, 10);
        break;
      case "path":
        cookie.path = setting || "/";
        break;
      case "httponly":
        cookie.httpOnly = true;
        break;
      case "secure":
        cookie.secure = true;
        break;
      case "samesite": {
        const mode = setting.toLowerCase();
        if (mode === "lax" || mode === "strict" || mode === "none")
          cookie.sameSite = mode;
        break;
      }
    }
  }
  cookie.clear = value === "" || cookie.maxAge === 0;
  return cookie;
}
