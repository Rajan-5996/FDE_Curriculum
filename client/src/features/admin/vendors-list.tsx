"use client";

import Link from "next/link";
import { RatingInline } from "@/features/products/product-panel";
import { RefundRateBadge } from "@/features/admin/lineage";
import { buttonClass } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { DetailList } from "@/components/ui/detail-list";
import { StoreIcon } from "@/components/ui/icons";
import { formatInr } from "@/lib/format";
import type { AdminVendor } from "@/lib/types";

const COLUMNS: Column<AdminVendor>[] = [
  {
    id: "name",
    header: "Vendor",
    cell: (v) => (
      <span className="flex items-center gap-2.5">
        <span className="inline-flex size-7 items-center justify-center rounded-md bg-success/14 text-base text-success">
          <StoreIcon />
        </span>
        <span>
          <span className="block font-medium">{v.name}</span>
          <span className="block text-xs text-faint">{v.specialty}</span>
        </span>
      </span>
    ),
    sort: (v) => v.name,
    csv: (v) => v.name,
  },
  {
    id: "place",
    header: "Location",
    cell: (v) => (
      <span className="text-subtle">
        {v.city}, {v.state}
      </span>
    ),
    sort: (v) => v.city,
    csv: (v) => `${v.city}, ${v.state}`,
    from: "md",
  },
  {
    id: "products",
    header: "Products",
    align: "right",
    cell: (v) => v.products,
    sort: (v) => v.products,
    csv: (v) => v.products,
    from: "lg",
  },
  {
    id: "customers",
    header: "Customers",
    align: "right",
    cell: (v) => v.customers,
    sort: (v) => v.customers,
    csv: (v) => v.customers,
    from: "md",
  },
  {
    id: "orders",
    header: "Orders",
    align: "right",
    cell: (v) => v.totals.orders,
    sort: (v) => v.totals.orders,
    csv: (v) => v.totals.orders,
  },
  {
    id: "revenue",
    header: "Sales",
    align: "right",
    cell: (v) => formatInr(v.totals.spent_inr),
    sort: (v) => v.totals.spent_inr,
    csv: (v) => v.totals.spent_inr,
  },
  {
    id: "refunds",
    header: "Refunds",
    align: "right",
    cell: (v) => v.totals.refunds,
    sort: (v) => v.totals.refunds,
    csv: (v) => v.totals.refunds,
    from: "sm",
  },
  {
    id: "rate",
    header: "Refund rate",
    align: "right",
    cell: (v) => <RefundRateBadge rate={v.totals.refund_rate} />,
    sort: (v) => v.totals.refund_rate,
    csv: (v) => `${Math.round(v.totals.refund_rate * 100)}%`,
    from: "sm",
  },
  {
    id: "rating",
    header: "Rating",
    align: "right",
    cell: (v) =>
      v.rating_avg === null ? (
        <span className="text-xs text-faint">No reviews</span>
      ) : (
        <span className="tabular-nums">
          ★ {v.rating_avg.toFixed(1)}{" "}
          <span className="text-xs text-faint">({v.review_count})</span>
        </span>
      ),
    sort: (v) => v.rating_avg ?? 0,
    csv: (v) => v.rating_avg,
    from: "lg",
  },
];

/** Every vendor with its sales and refund figures; a row opens its lineage. */
export function VendorsList({ vendors }: { vendors: AdminVendor[] }) {
  return (
    <DataTable
      rows={vendors}
      columns={COLUMNS}
      rowKey={(v) => String(v.vendor_id)}
      searchText={(v) =>
        `${v.name} ${v.city} ${v.state} ${v.specialty} ${v.email}`
      }
      searchPlaceholder="Search by vendor, city or speciality"
      defaultSort={{ id: "revenue", dir: "desc" }}
      exportName="vendors"
      noun="vendors"
      emptyIcon={<StoreIcon />}
      emptyTitle="No vendors match"
      detailTitle={(v) => v.name}
      detailSubtitle={(v) => `${v.city}, ${v.state}`}
      renderDetail={(v) => (
        <div className="space-y-5">
          <DetailList
            title="Vendor"
            items={[
              ["Speciality", v.specialty],
              ["Selling since", String(v.since_year)],
              ["Email", v.email],
              ["Phone", v.phone],
              [
                "Rating",
                <RatingInline
                  key="r"
                  product={
                    v.rating_avg === null
                      ? undefined
                      : {
                          item: v.name,
                          category: "",
                          image_url: null,
                          vendor: null,
                          rating_avg: v.rating_avg,
                          review_count: v.review_count,
                          reviews: [],
                        }
                  }
                />,
              ],
            ]}
          />
          <DetailList
            title="Sales"
            items={[
              ["Products", v.products],
              ["Customers", v.customers],
              ["Orders", v.totals.orders],
              ["Sales", formatInr(v.totals.spent_inr)],
              ["Refund requests", v.totals.refunds],
              ["Paid out", formatInr(v.totals.refunded_inr)],
            ]}
          />
        </div>
      )}
      detailFooter={(v) => (
        <Link
          href={`/admin/vendors/${v.vendor_id}`}
          className={buttonClass("primary")}
        >
          View lineage
        </Link>
      )}
    />
  );
}
