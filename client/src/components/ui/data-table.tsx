"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Drawer } from "@/components/ui/drawer";
import { EmptyState } from "@/components/ui/empty-state";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  RefreshIcon,
  SearchIcon,
  SortIcon,
} from "@/components/ui/icons";
import { Table, Td, Th } from "@/components/ui/table";
import { cn } from "@/lib/cn";

export type Column<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** a value to sort by; leave out to make the column unsortable */
  sort?: (row: T) => string | number;
  /** plain value for the CSV export; leave out to leave the column out of it */
  csv?: (row: T) => string | number | null;
  align?: "right";
  /** hide this column below the given breakpoint */
  from?: "sm" | "md" | "lg";
};

export type Tab<T> = {
  value: string;
  label: string;
  test: (row: T) => boolean;
};

const FROM = {
  sm: "hidden sm:table-cell",
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
};
const PAGE_SIZES = [10, 25, 50, 100];

/**
 * The list view every resource page uses: search, status tabs, sortable columns, pagination, CSV export,
 * and a side panel with the details of the clicked row. All of it works on the rows already loaded,
 * so there is nothing to wait for when you filter, sort or page.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  searchText,
  searchPlaceholder = "Search",
  tabs,
  detailTitle,
  detailSubtitle,
  renderDetail,
  detailFooter,
  exportName,
  emptyIcon,
  emptyTitle,
  emptyHint,
  defaultSort,
  noun = "items",
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  searchText: (row: T) => string;
  searchPlaceholder?: string;
  tabs?: Tab<T>[];
  detailTitle?: (row: T) => string;
  detailSubtitle?: (row: T) => string;
  renderDetail?: (row: T) => ReactNode;
  detailFooter?: (row: T) => ReactNode;
  exportName?: string;
  emptyIcon: ReactNode;
  emptyTitle: string;
  emptyHint?: string;
  defaultSort?: { id: string; dir: "asc" | "desc" };
  noun?: string;
}) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState(tabs?.[0]?.value ?? "");
  const [sort, setSort] = useState(defaultSort ?? null);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(25);
  const [openKey, setOpenKey] = useState<string | null>(null);

  const filtered = useMemo(() => {
    // "#1334" is how an order is shown, so typing it with the # must find it too
    const q = query.trim().toLowerCase().replace(/#/g, "");
    const active = tabs?.find((t) => t.value === tab);
    const kept = rows.filter(
      (r) =>
        (!active || active.test(r)) &&
        (!q || searchText(r).toLowerCase().replace(/#/g, "").includes(q)),
    );
    const col = sort && columns.find((c) => c.id === sort.id);
    if (!col?.sort || !sort) return kept;
    const by = col.sort;
    const sign = sort.dir === "asc" ? 1 : -1;
    return [...kept].sort((a, b) => {
      const x = by(a);
      const y = by(b);
      return (
        sign *
        (typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y), "en", { numeric: true }))
      );
    });
  }, [rows, columns, tabs, tab, query, sort, searchText]);

  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.min(page, pages - 1);
  const slice = filtered.slice(current * size, current * size + size);
  const first = filtered.length === 0 ? 0 : current * size + 1;
  const last = Math.min(filtered.length, current * size + size);
  const opened = openKey ? rows.find((r) => rowKey(r) === openKey) : undefined;

  function toggleSort(id: string) {
    setPage(0);
    setSort((s) =>
      s?.id !== id
        ? { id, dir: "asc" }
        : s.dir === "asc"
          ? { id, dir: "desc" }
          : null,
    );
  }

  function exportCsv() {
    const cols = columns.filter((c) => c.csv);
    const esc = (v: string | number | null) =>
      `"${String(v ?? "").replaceAll('"', '""')}"`;
    const body = [
      cols.map((c) => esc(c.header)).join(","),
      ...filtered.map((r) => cols.map((c) => esc(c.csv!(r))).join(",")),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([body], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exportName ?? "export"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <label className="relative w-full sm:w-72">
          <span className="sr-only">{searchPlaceholder}</span>
          <SearchIcon className="absolute top-1/2 left-2.5 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder={searchPlaceholder}
            className="h-9 w-full rounded-md border border-line-strong bg-surface pr-3 pl-8 text-sm outline-none transition-[border-color,box-shadow] placeholder:text-faint focus:border-accent focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--accent)_18%,transparent)]"
          />
        </label>
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            loading={refreshing}
            onClick={() => startRefresh(() => router.refresh())}
          >
            {!refreshing && <RefreshIcon />}
            Refresh
          </Button>
          {exportName && (
            <Button
              variant="secondary"
              size="sm"
              onClick={exportCsv}
              disabled={filtered.length === 0}
            >
              <DownloadIcon /> Export CSV
            </Button>
          )}
        </div>
      </div>

      {tabs && (
        <div
          role="tablist"
          aria-label="Filter by status"
          className="scroll-soft flex gap-1 overflow-x-auto border-b border-line px-3"
        >
          {tabs.map((t) => {
            const n = rows.filter(t.test).length;
            const on = t.value === tab;
            return (
              <button
                key={t.value}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => {
                  setTab(t.value);
                  setPage(0);
                }}
                className={cn(
                  "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-[0.8125rem] font-medium whitespace-nowrap transition-colors",
                  on
                    ? "border-accent text-accent-strong"
                    : "border-transparent text-subtle hover:text-fg",
                )}
              >
                {t.label}
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-[0.6875rem] text-faint tabular-nums">
                  {n}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState icon={emptyIcon} title={emptyTitle}>
          {emptyHint}
        </EmptyState>
      ) : (
        <Table>
          <thead className="border-b border-line">
            <tr>
              {columns.map((c) => {
                const dir = sort?.id === c.id ? sort.dir : null;
                return (
                  <Th
                    key={c.id}
                    aria-sort={
                      dir === "asc"
                        ? "ascending"
                        : dir === "desc"
                          ? "descending"
                          : undefined
                    }
                    className={cn(
                      c.align === "right" && "text-right",
                      c.from && FROM[c.from],
                    )}
                  >
                    {c.sort ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(c.id)}
                        className={cn(
                          "-mx-1 inline-flex items-center gap-1 rounded px-1 transition-colors hover:text-fg",
                          dir && "text-fg",
                        )}
                      >
                        {c.header}
                        {dir ? (
                          <ChevronDownIcon
                            className={cn(
                              "text-accent-strong transition-transform",
                              dir === "asc" && "rotate-180",
                            )}
                          />
                        ) : (
                          <SortIcon className="text-faint" />
                        )}
                      </button>
                    ) : (
                      c.header
                    )}
                  </Th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {slice.map((r) => {
              const key = rowKey(r);
              return (
                <tr
                  key={key}
                  tabIndex={renderDetail ? 0 : undefined}
                  onClick={renderDetail ? () => setOpenKey(key) : undefined}
                  onKeyDown={
                    renderDetail
                      ? (e) => e.key === "Enter" && setOpenKey(key)
                      : undefined
                  }
                  className={cn(
                    "transition-colors",
                    renderDetail && "cursor-pointer hover:bg-accent/6",
                    openKey === key && "bg-accent/8",
                  )}
                >
                  {columns.map((c) => (
                    <Td
                      key={c.id}
                      className={cn(
                        c.align === "right" && "text-right tabular-nums",
                        c.from && FROM[c.from],
                      )}
                    >
                      {c.cell(r)}
                    </Td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-[0.8125rem] text-subtle">
        <p aria-live="polite">
          {filtered.length === 0
            ? `No ${noun}`
            : `${first}–${last} of ${filtered.length} ${noun}`}
          {filtered.length !== rows.length && ` (filtered from ${rows.length})`}
        </p>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2">
            Rows
            <select
              value={size}
              onChange={(e) => {
                setSize(Number(e.target.value));
                setPage(0);
              }}
              className="h-8 rounded-md border border-line-strong bg-surface px-1.5 text-[0.8125rem] text-fg"
            >
              {PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              aria-label="Previous page"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
              className="px-1.5"
            >
              <ChevronLeftIcon className="text-base" />
            </Button>
            <span className="min-w-16 text-center tabular-nums">
              {current + 1} / {pages}
            </span>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Next page"
              disabled={current >= pages - 1}
              onClick={() => setPage(current + 1)}
              className="px-1.5"
            >
              <ChevronRightIcon className="text-base" />
            </Button>
          </div>
        </div>
      </div>

      {renderDetail && detailTitle && (
        <Drawer
          open={!!opened}
          onClose={() => setOpenKey(null)}
          title={opened ? detailTitle(opened) : ""}
          subtitle={opened ? detailSubtitle?.(opened) : undefined}
          footer={opened && detailFooter?.(opened)}
        >
          {opened && renderDetail(opened)}
        </Drawer>
      )}
    </Card>
  );
}
