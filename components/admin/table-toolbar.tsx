"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

export interface FilterTab {
  value: string;
  label: string;
  count: number;
}

export type TableViewMode = "list" | "card";

interface TableToolbarProps {
  basePath: string;
  searchPlaceholder: string;
  currentQuery?: string;
  currentFilter?: string;
  filterParamName?: string;
  filterLabel?: string;
  filters?: FilterTab[];
  enableViewToggle?: boolean;
  currentView?: TableViewMode;
}

function buildToolbarHref(
  basePath: string,
  options: {
    filterParamName: string;
    filterValue?: string;
    query?: string;
    view?: TableViewMode;
  }
) {
  const params = new URLSearchParams();
  if (options.filterValue && options.filterValue !== "all") {
    params.set(options.filterParamName, options.filterValue);
  }
  if (options.query) {
    params.set("q", options.query);
  }
  if (options.view === "card") {
    params.set("view", "card");
  }
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function TableToolbar({
  basePath,
  searchPlaceholder,
  currentQuery = "",
  currentFilter = "all",
  filterParamName = "status",
  filterLabel = "Filter Status",
  filters,
  enableViewToggle = false,
  currentView = "list",
}: TableToolbarProps) {
  const router = useRouter();

  const totalCount =
    filters?.find((f) => f.value === currentFilter)?.count ??
    filters?.[0]?.count;

  const hasActiveFilter = Boolean(
    currentQuery || (currentFilter && currentFilter !== "all")
  );

  const resetHref = buildToolbarHref(basePath, {
    filterParamName,
    view: currentView,
  });

  const listViewHref = buildToolbarHref(basePath, {
    filterParamName,
    filterValue: currentFilter,
    query: currentQuery,
    view: "list",
  });

  const cardViewHref = buildToolbarHref(basePath, {
    filterParamName,
    filterValue: currentFilter,
    query: currentQuery,
    view: "card",
  });

  const gridColsClass =
    filters && filters.length > 0
      ? enableViewToggle
        ? "sm:grid-cols-[1fr_220px_auto]"
        : "sm:grid-cols-[1fr_240px]"
      : enableViewToggle
        ? "sm:grid-cols-[1fr_auto]"
        : "sm:grid-cols-1";

  return (
    <div className="border-b border-border bg-surface">
      <div
        className={`grid grid-cols-1 items-end gap-4 border-b border-border/70 px-5 py-4 ${gridColsClass}`}
      >
        <form
          action={basePath}
          method="get"
          suppressHydrationWarning
          className="w-full space-y-1.5"
        >
          {currentFilter && currentFilter !== "all" && (
            <input
              type="hidden"
              name={filterParamName}
              value={currentFilter}
              suppressHydrationWarning
            />
          )}
          {enableViewToggle && currentView === "card" && (
            <input
              type="hidden"
              name="view"
              value="card"
              suppressHydrationWarning
            />
          )}
          <label
            htmlFor={`search-${basePath}`}
            className="block text-xs font-semibold text-ink"
          >
            Pencarian Data
          </label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                id={`search-${basePath}`}
                type="search"
                name="q"
                defaultValue={currentQuery}
                placeholder={searchPlaceholder}
                suppressHydrationWarning
                className="h-10 w-full rounded-xl border border-border bg-bg/60 pl-9 pr-3 text-xs text-ink placeholder:text-ink-muted/80 focus:border-brand focus:bg-surface"
              />
            </div>
            {hasActiveFilter && (
              <Link
                href={resetHref}
                className="inline-flex h-10 shrink-0 items-center rounded-xl border border-border bg-surface px-3 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
              >
                Reset
              </Link>
            )}
          </div>
        </form>

        {filters && filters.length > 0 && (
          <div className="w-full space-y-1.5">
            <label
              htmlFor={`filter-${basePath}`}
              className="block text-xs font-semibold text-ink"
            >
              {filterLabel}
            </label>
            <div className="relative">
              <select
                id={`filter-${basePath}`}
                value={currentFilter}
                suppressHydrationWarning
                onChange={(e) =>
                  router.push(
                    buildToolbarHref(basePath, {
                      filterParamName,
                      filterValue: e.target.value,
                      query: currentQuery,
                      view: currentView,
                    })
                  )
                }
                className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-border bg-bg/60 pl-3.5 pr-9 text-xs font-medium text-ink transition-colors hover:border-brand/40 focus:border-brand focus:bg-surface"
              >
                {filters.map((tab) => (
                  <option key={tab.value} value={tab.value}>
                    {tab.label} ({tab.count})
                  </option>
                ))}
              </select>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </div>
          </div>
        )}

        {enableViewToggle && (
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-ink">
              Tampilan
            </span>
            <div
              role="group"
              aria-label="Pilih mode tampilan daftar atau kartu"
              className="inline-flex h-10 divide-x divide-ink/25 overflow-hidden rounded-full border border-ink/30 bg-surface"
            >
              <Link
                href={listViewHref}
                scroll={false}
                aria-label="Tampilan baris tabel"
                aria-current={currentView === "list" ? "true" : undefined}
                title="Tampilan Tabel"
                className={`inline-flex min-w-14 items-center justify-center gap-1.5 px-3.5 transition-colors duration-150 ${
                  currentView === "list"
                    ? "bg-[#D3EEF9] text-brand"
                    : "bg-surface text-ink hover:bg-surface-muted"
                }`}
              >
                {currentView === "list" && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-4 w-4 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                )}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-4 w-4 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="4" x2="20" y1="7" y2="7" />
                  <line x1="4" x2="20" y1="12" y2="12" />
                  <line x1="4" x2="20" y1="17" y2="17" />
                </svg>
              </Link>

              <Link
                href={cardViewHref}
                scroll={false}
                aria-label="Tampilan kartu grid"
                aria-current={currentView === "card" ? "true" : undefined}
                title="Tampilan Card"
                className={`inline-flex min-w-14 items-center justify-center gap-1.5 px-3.5 transition-colors duration-150 ${
                  currentView === "card"
                    ? "bg-[#D3EEF9] text-brand"
                    : "bg-surface text-ink hover:bg-surface-muted"
                }`}
              >
                {currentView === "card" && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-4 w-4 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                )}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-4 w-4 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect width="7" height="7" x="3" y="3" rx="1.2" />
                  <rect width="7" height="7" x="14" y="3" rx="1.2" />
                  <rect width="7" height="7" x="14" y="14" rx="1.2" />
                  <rect width="7" height="7" x="3" y="14" rx="1.2" />
                </svg>
              </Link>
            </div>
          </div>
        )}
      </div>

      {totalCount !== undefined && (
        <div className="flex items-center justify-between gap-3 bg-surface-muted/25 px-5 py-3 text-xs">
          <div className="flex items-center gap-2 font-medium text-ink">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-success-ink"
            />
            <span>
              Menampilkan{" "}
              <strong className="font-bold tabular-nums">{totalCount}</strong>{" "}
              data terfilter
            </span>
          </div>
          <span className="text-ink-muted">
            Maksimal 15 {currentView === "card" ? "kartu" : "baris"} / halaman
          </span>
        </div>
      )}
    </div>
  );
}
