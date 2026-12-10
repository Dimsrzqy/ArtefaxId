import Link from "next/link";

interface PaginationProps {
  totalItems: number;
  currentPage: number;
  pageSize?: number;
  basePath: string;
  extraParams?: Record<string, string | undefined>;
}

export function paginateList<T>(
  items: T[],
  rawPage: string | undefined,
  pageSize = 15
) {
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const parsed = Number(rawPage ?? "1");
  const currentPage =
    Number.isFinite(parsed) && parsed >= 1
      ? Math.min(Math.floor(parsed), totalPages)
      : 1;
  const start = (currentPage - 1) * pageSize;
  const pagedItems = items.slice(start, start + pageSize);

  return {
    pagedItems,
    currentPage,
    totalPages,
    totalItems,
    pageSize,
  };
}

function buildHref(
  basePath: string,
  page: number,
  extraParams?: Record<string, string | undefined>
) {
  const params = new URLSearchParams();
  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      if (v) params.set(k, v);
    }
  }
  if (page > 1) {
    params.set("page", String(page));
  }
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function Pagination({
  totalItems,
  currentPage,
  pageSize = 15,
  basePath,
  extraParams,
}: PaginationProps) {
  if (totalItems === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="flex flex-col justify-between gap-3 border-t border-border bg-surface-muted/35 px-5 py-3.5 text-xs sm:flex-row sm:items-center">
      <p className="tabular-nums text-ink-muted">
        Menampilkan{" "}
        <span className="font-semibold text-ink">
          {startItem}&ndash;{endItem}
        </span>{" "}
        dari <span className="font-semibold text-ink">{totalItems}</span> data
      </p>

      {totalPages > 1 && (
        <nav
          aria-label="Navigasi halaman tabel"
          className="flex items-center gap-1.5"
        >
          {currentPage > 1 ? (
            <Link
              href={buildHref(basePath, currentPage - 1, extraParams)}
              className="inline-flex min-h-9 items-center justify-center rounded-lg border border-border bg-surface px-3 font-medium text-ink transition-colors hover:bg-surface-muted"
            >
              Sebelumnya
            </Link>
          ) : (
            <span className="inline-flex min-h-9 cursor-not-allowed items-center justify-center rounded-lg border border-border bg-surface/60 px-3 font-medium text-ink-muted opacity-50">
              Sebelumnya
            </span>
          )}

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
            const isCurrent = page === currentPage;
            return (
              <Link
                key={page}
                href={buildHref(basePath, page, extraParams)}
                aria-current={isCurrent ? "page" : undefined}
                className={`inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg px-2.5 font-semibold tabular-nums transition-colors ${
                  isCurrent
                    ? "bg-brand text-brand-ink"
                    : "border border-border bg-surface text-ink hover:bg-surface-muted"
                }`}
              >
                {page}
              </Link>
            );
          })}

          {currentPage < totalPages ? (
            <Link
              href={buildHref(basePath, currentPage + 1, extraParams)}
              className="inline-flex min-h-9 items-center justify-center rounded-lg border border-border bg-surface px-3 font-medium text-ink transition-colors hover:bg-surface-muted"
            >
              Berikutnya
            </Link>
          ) : (
            <span className="inline-flex min-h-9 cursor-not-allowed items-center justify-center rounded-lg border border-border bg-surface/60 px-3 font-medium text-ink-muted opacity-50">
              Berikutnya
            </span>
          )}
        </nav>
      )}
    </div>
  );
}
