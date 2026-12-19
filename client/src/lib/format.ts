/** "3 minutes ago" for a timestamp, worked out on the server so the page and the browser agree. */
export function waitingFor(iso: string | null, now = Date.now()): string {
  if (!iso) return "just now";
  const seconds = Math.max(
    0,
    Math.round((now - new Date(iso).getTime()) / 1000),
  );
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (seconds < 60) return "just now";
  if (seconds < 3600) return rtf.format(-Math.round(seconds / 60), "minute");
  if (seconds < 86_400) return rtf.format(-Math.round(seconds / 3600), "hour");
  return rtf.format(-Math.round(seconds / 86_400), "day");
}

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
/** 2499 → ₹2,499 */
export const formatInr = (n: number) => inr.format(n);

/** "2026-12-11" or an ISO timestamp → "11 Dec 2026". Fixed locale and zone, so server and browser agree. */
export function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
