"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ProductPanel, RatingInline } from "@/features/products/product-panel";
import { RefundStatus } from "@/features/customer/status";
import { buttonClass } from "@/components/ui/button";
import { DataTable, type Column, type Tab } from "@/components/ui/data-table";
import { DetailList } from "@/components/ui/detail-list";
import { ProductThumb } from "@/components/ui/product-thumb";
import { ReceiptIcon } from "@/components/ui/icons";
import { formatDate, formatInr } from "@/lib/format";
import type { AdminRefund, ProductInfo } from "@/lib/types";

const tab = (value: string, label = value): Tab<AdminRefund> => ({
  value,
  label,
  test: (r) => r.status === value,
});
const TABS: Tab<AdminRefund>[] = [
  { value: "all", label: "All", test: () => true },
  tab("Pending approval", "Pending"),
  tab("Processing"),
  tab("Completed"),
  tab("Rejected"),
];

const makeColumns = (by: Map<string, ProductInfo>): Column<AdminRefund>[] => [
  {
    id: "id",
    header: "Refund",
    cell: (r) => (
      <span className="font-mono text-[0.8125rem]">{r.refund_id}</span>
    ),
    sort: (r) => r.refund_id,
    csv: (r) => r.refund_id,
  },
  {
    id: "customer",
    header: "Customer",
    cell: (r) => (
      <span>
        <span className="font-medium">{r.customer_name}</span>
        <span className="ml-2 font-mono text-xs text-faint">
          {r.customer_id}
        </span>
      </span>
    ),
    sort: (r) => r.customer_name,
    csv: (r) => `${r.customer_name} (${r.customer_id})`,
  },
  {
    id: "item",
    header: "Item",
    cell: (r) => (
      <span className="flex items-center gap-3">
        <ProductThumb src={r.image_url} name={r.item ?? "Product"} />
        <span>
          {r.item ?? "—"}
          <span className="ml-2 font-mono text-xs text-faint">
            #{r.order_id}
          </span>
        </span>
      </span>
    ),
    sort: (r) => r.item ?? "",
    csv: (r) => r.item,
    from: "md",
  },
  {
    id: "category",
    header: "Category",
    cell: (r) => <span className="text-subtle">{r.category ?? "—"}</span>,
    sort: (r) => r.category ?? "",
    csv: (r) => r.category,
    from: "lg",
  },
  {
    id: "rating",
    header: "Rating",
    cell: (r) => <RatingInline product={by.get(r.item ?? "")} />,
    sort: (r) => by.get(r.item ?? "")?.rating_avg ?? 0,
    csv: (r) => by.get(r.item ?? "")?.rating_avg ?? null,
    from: "md",
  },
  {
    id: "amount",
    header: "Amount",
    align: "right",
    cell: (r) => formatInr(r.amount_inr),
    sort: (r) => r.amount_inr,
    csv: (r) => r.amount_inr,
  },
  {
    id: "status",
    header: "Status",
    cell: (r) => <RefundStatus status={r.status} />,
    sort: (r) => r.status,
    csv: (r) => r.status,
  },
  {
    id: "requested",
    header: "Requested",
    cell: (r) => (
      <span className="text-subtle">{formatDate(r.requested_on)}</span>
    ),
    sort: (r) => r.requested_on,
    csv: (r) => r.requested_on,
    from: "lg",
  },
  {
    id: "decided",
    header: "Decided by",
    cell: (r) => <span className="text-subtle">{r.decided_by ?? "—"}</span>,
    sort: (r) => r.decided_by ?? "",
    csv: (r) => r.decided_by,
    from: "lg",
  },
];

/** Every refund request from every customer. Click a row for the customer's reason and the order behind it. */
export function RefundRequests({
  refunds,
  products,
}: {
  refunds: AdminRefund[];
  products: ProductInfo[];
}) {
  const byItem = useMemo(
    () => new Map(products.map((p) => [p.item, p])),
    [products],
  );
  const columns = useMemo(() => makeColumns(byItem), [byItem]);
  return (
    <DataTable
      rows={refunds}
      columns={columns}
      rowKey={(r) => r.refund_id}
      searchText={(r) =>
        `${r.refund_id} ${r.customer_name} ${r.customer_id} ${r.order_id} ${r.item ?? ""} ${r.category ?? ""} ${r.reason}`
      }
      searchPlaceholder="Search by customer, order, refund or item"
      tabs={TABS}
      defaultSort={{ id: "requested", dir: "desc" }}
      exportName="refund-requests"
      noun="refund requests"
      emptyIcon={<ReceiptIcon />}
      emptyTitle="No refund requests match"
      emptyHint="Try another status or clear the search."
      detailTitle={(r) => r.refund_id}
      detailSubtitle={(r) => `${r.customer_name} · ${r.customer_id}`}
      renderDetail={(r) => (
        <div className="space-y-5">
          <ProductThumb
            src={r.image_url}
            name={r.item ?? "Product"}
            size="lg"
          />
          <DetailList
            title="Request"
            items={[
              ["Status", <RefundStatus key="s" status={r.status} />],
              [
                "Amount",
                <span key="a" className="font-medium tabular-nums">
                  {formatInr(r.amount_inr)}
                </span>,
              ],
              ["Requested", formatDate(r.requested_on)],
              ["Decided by", r.decided_by ?? "Not decided yet"],
              ["Reason", r.reason],
            ]}
          />
          <DetailList
            title="Order"
            items={[
              ["Order", `#${r.order_id}`],
              ["Item", r.item ?? "—"],
              ["Category", r.category ?? "—"],
              ["Customer", `${r.customer_name} (${r.customer_id})`],
            ]}
          />
          <ProductPanel product={byItem.get(r.item ?? "")} />
        </div>
      )}
      detailFooter={(r) =>
        r.status === "Pending approval" && (
          <Link href="/dashboard" className={buttonClass("primary")}>
            Decide in the approval queue
          </Link>
        )
      }
    />
  );
}
