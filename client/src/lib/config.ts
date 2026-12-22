/** Where the Next.js server reaches the API. The browser never calls it directly. */
export const API_BASE = `${(process.env.API_URL ?? "http://localhost:8000").replace(/\/$/, "")}/api/agent/v1`;

/** The encrypted session cookie the backend sets. */
export const COOKIE_NAME = "_ras";
