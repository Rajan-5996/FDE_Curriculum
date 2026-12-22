"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ProductPanel, RatingInline } from "@/features/products/product-panel";
import { OrderStatus } from "@/features/customer/status";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { DataTable, type Column, type Tab } from "@/components/ui/data-table";
import { DetailList } from "@/components/ui/detail-list";
import { ProductThumb } from "@/components/ui/product-thumb";
import { BoxIcon } from "@/components/ui/icons";
import { formatDate, formatInr } from "@/lib/format";
import type { Order, ProductInfo } from "@/lib/types";

const TABS: Tab<Order>[] = [
  { value: "all", label: "All", test: () => true },
  {
    value: "Delivered",
    label: "Delivered",
    test: (o) => o.status === "Delivered",
  },
  { value: "Shipped", label: "Shipped", test: (o) => o.status === "Shipped" },
  {
    value: "Cancelled",
    label: "Cancelled",
    test: (o) => o.status === "Cancelled",
  },
];

const makeColumns = (by: Map<string, ProductInfo>): Column<Order>[] => [
  {
    id: "id",
    header: "Order",
    cell: (o) => (
      <span className="font-mono text-[0.8125rem]">#{o.order_id}</span>
    ),
    sort: (o) => Number(o.order_id),
    csv: (o) => o.order_id,
  },
  {
    id: "item",
    header: "Item",
    cell: (o) => (
      <span className="flex items-center gap-3">
        <ProductThumb src={o.image_url} name={o.item} />
        <span className="min-w-0">
          <span className="block font-medium">{o.item}</span>
          <span className="block text-xs text-faint">
            {by.get(o.item)?.vendor?.name ?? o.category}
          </span>
        </span>
      </span>
    ),
    sort: (o) => o.item,
    csv: (o) => o.item,
  },
  {
    id: "category",
    header: "Category",
    cell: (o) => <span className="text-subtle">{o.category}</span>,
    sort: (o) => o.category,
    csv: (o) => o.category,
    from: "md",
  },
  {
    id: "rating",
    header: "Rating",
    cell: (o) => <RatingInline product={by.get(o.item ?? "")} />,
    sort: (o) => by.get(o.item ?? "")?.rating_avg ?? 0,
    csv: (o) => by.get(o.item ?? "")?.rating_avg ?? null,
    from: "md",
  },
  {
    id: "amount",
    header: "Amount",
    align: "right",
    cell: (o) => formatInr(o.amount_inr),
    sort: (o) => o.amount_inr,
    csv: (o) => o.amount_inr,
  },
  {
    id: "status",
    header: "Status",
    cell: (o) => <OrderStatus status={o.status} />,
    sort: (o) => o.status,
    csv: (o) => o.status,
  },
  {
    id: "delivered",
    header: "Delivered",
    cell: (o) => (
      <span className="text-subtle">{formatDate(o.delivered_date)}</span>
    ),
    sort: (o) => o.delivered_date ?? "",
    csv: (o) => o.delivered_date,
    from: "lg",
  },
  {
    id: "window",
    header: "Return window",
    cell: (o) =>
      !o.refundable ? (
        <Badge>No returns</Badge>
      ) : o.return_by ? (
        <Badge tone={o.return_open ? "success" : "neutral"}>
          {o.return_open ? `Open until ${formatDate(o.return_by)}` : "Closed"}
        </Badge>
      ) : (
        <span className="text-faint">—</span>
      ),
    csv: (o) =>
      o.return_by ? `${o.return_open ? "open" : "closed"} ${o.return_by}` : "",
    from: "lg",
  },
];

/** Every order on the account: filter, sort, page, export, and open one for its policy and refund state. */
export function OrdersList({
  orders,
  products,
}: {
  orders: Order[];
  products: ProductInfo[];
}) {
  const byItem = useMemo(
    () => new Map(products.map((p) => [p.item, p])),
    [products],
  );
  const columns = useMemo(() => makeColumns(byItem), [byItem]);
  return (
    <DataTable
      rows={orders}
      columns={columns}
      rowKey={(o) => o.order_id}
      searchText={(o) => `${o.order_id} ${o.item} ${o.category} ${o.status}`}
      searchPlaceholder="Search by order, item or category"
      tabs={TABS}
      defaultSort={{ id: "id", dir: "desc" }}
      exportName="orders"
      noun="orders"
      emptyIcon={<BoxIcon />}
      emptyTitle="No orders match"
      emptyHint="Try another status or clear the search."
      detailTitle={(o) => o.item}
      detailSubtitle={(o) => `Order #${o.order_id}`}
      renderDetail={(o) => (
        <div className="space-y-5">
          <ProductThumb src={o.image_url} name={o.item} size="lg" />
          <DetailList
            title="Order"
            items={[
              ["Status", <OrderStatus key="s" status={o.status} />],
              [
                "Amount",
                <span key="a" className="font-medium tabular-nums">
                  {formatInr(o.amount_inr)}
                </span>,
              ],
              ["Category", o.category],
              ["Delivered on", formatDate(o.delivered_date)],
            ]}
          />
          <DetailList
            title="Return policy"
            items={[
              [
                "Window",
                o.refundable ? `${o.window_days} days` : "Not refundable",
              ],
              ["Condition", o.policy_note ?? "—"],
              ["Return by", o.return_by ? formatDate(o.return_by) : "—"],
            ]}
          />
          <ProductPanel product={byItem.get(o.item ?? "")} />
        </div>
      )}
      detailFooter={(o) => (
        <>
          <Link href="/chat" className={buttonClass("primary")}>
            Ask the assistant about this order
          </Link>
          {o.refund_id && (
            <Link href="/refunds" className={buttonClass("secondary")}>
              View refund {o.refund_id}
            </Link>
          )}
        </>
      )}
    />
  );
}
