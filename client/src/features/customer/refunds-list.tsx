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
import { cn } from "@/lib/cn";
import { formatDate, formatInr } from "@/lib/format";
import type { Refund, ProductInfo } from "@/lib/types";

const STEPS = ["Requested", "Reviewed", "Paid out"] as const;

/** How far a refund has got: 0-based index of the last reached step, and whether it ended badly. */
function progress(status: string): { reached: number; failed: boolean } {
  if (status === "Completed") return { reached: 2, failed: false };
  if (status === "Rejected") return { reached: 1, failed: true };
  if (status === "Processing") return { reached: 1, failed: false };
  return { reached: 0, failed: false }; // Pending approval
}

function Timeline({ status }: { status: string }) {
  const { reached, failed } = progress(status);
  return (
    <ol className="flex items-center gap-2" aria-label={`Progress: ${status}`}>
      {STEPS.map((label, i) => {
        const done = i <= reached;
        const bad = failed && i === reached;
        return (
          <li
            key={label}
            className="flex flex-1 items-center gap-2 last:flex-none"
          >
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  "size-2.5 rounded-full",
                  bad ? "bg-danger" : done ? "bg-accent" : "bg-line-strong",
                )}
              />
              <span
                className={cn(
                  "text-xs",
                  done ? "text-fg" : "text-faint",
                  bad && "text-danger",
                )}
              >
                {bad ? "Rejected" : label}
              </span>
            </span>
            {i < STEPS.length - 1 && (
              <span className="h-px flex-1 bg-line-strong">
                <span
                  className={cn(
                    "block h-full",
                    i < reached ? "bg-accent" : "bg-transparent",
                  )}
                />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const tab = (value: string, label = value): Tab<Refund> => ({
  value,
  label,
  test: (r) => r.status === value,
});
const TABS: Tab<Refund>[] = [
  { value: "all", label: "All", test: () => true },
  tab("Pending approval", "Pending"),
  tab("Processing"),
  tab("Completed"),
  tab("Rejected"),
];

const makeColumns = (by: Map<string, ProductInfo>): Column<Refund>[] => [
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
    id: "item",
    header: "Item",
    cell: (r) => (
      <span className="flex items-center gap-3">
        <ProductThumb src={r.image_url} name={r.item ?? "Product"} />
        <span className="font-medium">{r.item ?? `Order #${r.order_id}`}</span>
      </span>
    ),
    sort: (r) => r.item ?? "",
    csv: (r) => r.item,
  },
  {
    id: "order",
    header: "Order",
    cell: (r) => (
      <span className="font-mono text-[0.8125rem] text-subtle">
        #{r.order_id}
      </span>
    ),
    sort: (r) => Number(r.order_id),
    csv: (r) => r.order_id,
    from: "md",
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
    id: "reason",
    header: "Reason",
    cell: (r) => <span className="text-subtle">{r.reason}</span>,
    sort: (r) => r.reason,
    csv: (r) => r.reason,
    from: "lg",
  },
];

export function RefundsList({
  refunds,
  products,
}: {
  refunds: Refund[];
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
        `${r.refund_id} ${r.order_id} ${r.item ?? ""} ${r.reason} ${r.status}`
      }
      searchPlaceholder="Search by refund, order, item or reason"
      tabs={TABS}
      defaultSort={{ id: "requested", dir: "desc" }}
      exportName="refunds"
      noun="refunds"
      emptyIcon={<ReceiptIcon />}
      emptyTitle="No refunds"
      emptyHint="When you ask the assistant for a refund, you can follow it here."
      detailTitle={(r) => r.item ?? `Order #${r.order_id}`}
      detailSubtitle={(r) => `${r.refund_id} · Order #${r.order_id}`}
      renderDetail={(r) => (
        <div className="space-y-5">
          <ProductThumb
            src={r.image_url}
            name={r.item ?? "Product"}
            size="lg"
          />
          <div className="rounded-lg border border-line p-4">
            <p className="mb-4 text-2xl font-semibold tracking-tight tabular-nums">
              {formatInr(r.amount_inr)}
            </p>
            <Timeline status={r.status} />
          </div>
          <DetailList
            items={[
              ["Status", <RefundStatus key="s" status={r.status} />],
              ["Requested", formatDate(r.requested_on)],
              ["Decided by", r.decided_by ?? "Not decided yet"],
              ["Reason", r.reason],
            ]}
          />
          <ProductPanel product={byItem.get(r.item ?? "")} />
        </div>
      )}
      detailFooter={() => (
        <Link href="/orders" className={buttonClass("secondary")}>
          View orders
        </Link>
      )}
    />
  );
}
