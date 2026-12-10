"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

export interface FilterTab {
  value: string;
  label: string;
  count: number;
}

interface TableToolbarProps {
  basePath: string;
  searchPlaceholder: string;
  currentQuery?: string;
  currentFilter?: string;
  filterParamName?: string;
  filters?: FilterTab[];
}

function buildFilterHref(
  basePath: string,
  filterParamName: string,
  filterValue: string,
  currentQuery?: string
) {
  const params = new URLSearchParams();
  if (filterValue && filterValue !== "all") {
    params.set(filterParamName, filterValue);
  }
  if (currentQuery) {
    params.set("q", currentQuery);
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
  filters,
}: TableToolbarProps) {
  const router = useRouter();

  const totalCount =
    filters?.find((f) => f.value === currentFilter)?.count ??
    filters?.[0]?.count;

  const hasActiveFilter = Boolean(
    currentQuery || (currentFilter && currentFilter !== "all")
  );

  return (
    <div className="border-b border-border bg-surface">
      <div className="grid grid-cols-1 items-end gap-4 border-b border-border/70 px-5 py-4 sm:grid-cols-[1fr_240px]">
        <form action={basePath} method="get" className="w-full space-y-1.5">
          {currentFilter && currentFilter !== "all" && (
            <input type="hidden" name={filterParamName} value={currentFilter} />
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
                className="h-10 w-full rounded-xl border border-border bg-bg/60 pl-9 pr-3 text-xs text-ink placeholder:text-ink-muted/80 focus:border-brand focus:bg-surface"
              />
            </div>
            {hasActiveFilter && (
              <Link
                href={basePath}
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
              Filter Status
            </label>
            <div className="relative">
              <select
                id={`filter-${basePath}`}
                value={currentFilter}
                onChange={(e) =>
                  router.push(
                    buildFilterHref(
                      basePath,
                      filterParamName,
                      e.target.value,
                      currentQuery
                    )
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
          <span className="text-ink-muted">Maksimal 15 baris / halaman</span>
        </div>
      )}
    </div>
  );
}
