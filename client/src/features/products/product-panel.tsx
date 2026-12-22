import { DetailList } from "@/components/ui/detail-list";
import { Stars } from "@/components/ui/stars";
import { formatDate } from "@/lib/format";
import type { ProductInfo } from "@/lib/types";

/** "★★★★☆ 4.2 (7)" on one line, or "No reviews yet". Used inside table rows. */
export function RatingInline({
  product,
}: {
  product: ProductInfo | undefined;
}) {
  if (!product || product.rating_avg === null)
    return <span className="text-xs text-faint">No reviews</span>;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Stars value={product.rating_avg} />
      <span className="text-[0.8125rem] font-medium tabular-nums">
        {product.rating_avg.toFixed(1)}
      </span>
      <span className="text-xs text-faint tabular-nums">
        ({product.review_count})
      </span>
    </span>
  );
}

/** Everything the catalogue knows about a product: rating summary, the vendor, and people's reviews. */
export function ProductPanel({
  product,
}: {
  product: ProductInfo | undefined;
}) {
  if (!product) return null;
  const counts = [5, 4, 3, 2, 1].map((s) => ({
    stars: s,
    n: product.reviews.filter((r) => r.rating === s).length,
  }));
  const v = product.vendor;
  return (
    <div className="space-y-5">
      {v && (
        <DetailList
          title="Vendor"
          items={[
            [
              "Sold by",
              <span key="n" className="font-medium">
                {v.name}
              </span>,
            ],
            ["Speciality", v.specialty],
            ["Location", `${v.city}, ${v.state}`],
            ["Selling since", String(v.since_year)],
            ["Email", v.email],
            ["Phone", v.phone],
          ]}
        />
      )}

      <section className="space-y-3">
        <h3 className="text-xs font-medium tracking-wide text-faint uppercase">
          Ratings and reviews
        </h3>
        {product.rating_avg === null ? (
          <p className="text-sm text-subtle">No reviews yet.</p>
        ) : (
          <>
            <div className="flex items-center gap-5 rounded-lg border border-line p-4">
              <div className="text-center">
                <p className="text-3xl font-semibold tabular-nums">
                  {product.rating_avg.toFixed(1)}
                </p>
                <Stars value={product.rating_avg} className="text-base" />
                <p className="mt-1 text-xs text-faint">
                  {product.review_count} review
                  {product.review_count === 1 ? "" : "s"}
                </p>
              </div>
              <ul className="flex-1 space-y-1">
                {counts.map((c) => (
                  <li
                    key={c.stars}
                    className="flex items-center gap-2 text-xs text-subtle"
                  >
                    <span className="w-3 tabular-nums">{c.stars}</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full bg-warning"
                        style={{
                          width: `${(c.n / product.review_count) * 100}%`,
                        }}
                      />
                    </span>
                    <span className="w-4 text-right tabular-nums">{c.n}</span>
                  </li>
                ))}
              </ul>
            </div>
            <ul className="divide-y divide-line rounded-lg border border-line">
              {product.reviews.map((r) => (
                <li key={r.review_id} className="space-y-1 px-3.5 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium">{r.reviewer}</span>
                    <span className="text-xs text-faint">
                      {formatDate(r.reviewed_on)}
                    </span>
                  </div>
                  <Stars value={r.rating} />
                  <p className="text-sm text-pretty text-subtle">{r.comment}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
