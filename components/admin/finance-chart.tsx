"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

export interface FinanceChartTransaction {
  type: "masuk" | "keluar";
  amount: number;
  transaction_date: string;
}

type PeriodMode = "hari" | "2minggu" | "bulan" | "tahun";

interface ChartBucket {
  key: string;
  label: string;
  masuk: number;
  keluar: number;
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatCompactRupiah(amount: number): string {
  if (amount <= 0) return "0";
  if (amount >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toFixed(1).replace(".0", "").replace(".", ",")} M`;
  }
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace(".0", "").replace(".", ",")} jt`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)} rb`;
  }
  return String(Math.round(amount));
}

function parseIsoDate(dateStr: string): Date | null {
  const clean = dateStr.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const [y, m, d] = clean.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatDateKey(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildBuckets(
  transactions: FinanceChartTransaction[],
  period: PeriodMode
): ChartBucket[] {
  const validDates = transactions
    .map((t) => parseIsoDate(t.transaction_date))
    .filter((d): d is Date => Boolean(d))
    .sort((a, b) => a.getTime() - b.getTime());

  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const anchor =
    validDates[0] ??
    new Date(
      Date.UTC(
        nowWib.getUTCFullYear(),
        nowWib.getUTCMonth(),
        nowWib.getUTCDate()
      )
    );

  const sums = new Map<string, { masuk: number; keluar: number }>();

  for (const trx of transactions) {
    const parsed = parseIsoDate(trx.transaction_date);
    if (!parsed) continue;

    let key = "";
    if (period === "hari" || period === "2minggu") {
      key = formatDateKey(parsed);
    } else if (period === "bulan") {
      key = `${parsed.getUTCFullYear()}-${String(parsed.getUTCMonth() + 1).padStart(2, "0")}`;
    } else {
      key = String(parsed.getUTCFullYear());
    }

    const current = sums.get(key) ?? { masuk: 0, keluar: 0 };
    const amount = Number(trx.amount ?? 0);
    if (trx.type === "masuk") {
      current.masuk += amount;
    } else {
      current.keluar += amount;
    }
    sums.set(key, current);
  }

  const buckets: ChartBucket[] = [];

  if (period === "hari" || period === "2minggu") {
    const totalDays = period === "hari" ? 7 : 14;
    for (let i = 0; i < totalDays; i++) {
      const d = new Date(anchor.getTime() + i * 24 * 60 * 60 * 1000);
      const key = formatDateKey(d);
      const label = new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }).format(d);
      const val = sums.get(key) ?? { masuk: 0, keluar: 0 };
      buckets.push({ key, label, masuk: val.masuk, keluar: val.keluar });
    }
  } else if (period === "bulan") {
    for (let i = 0; i < 6; i++) {
      const d = new Date(
        Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + i, 1)
      );
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      const label = new Intl.DateTimeFormat("id-ID", {
        month: "short",
        year: "2-digit",
        timeZone: "UTC",
      }).format(d);
      const val = sums.get(key) ?? { masuk: 0, keluar: 0 };
      buckets.push({ key, label, masuk: val.masuk, keluar: val.keluar });
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const y = anchor.getUTCFullYear() + i;
      const key = String(y);
      const val = sums.get(key) ?? { masuk: 0, keluar: 0 };
      buckets.push({ key, label: key, masuk: val.masuk, keluar: val.keluar });
    }
  }

  return buckets;
}

const PERIOD_SUBTITLE: Record<PeriodMode, string> = {
  hari: "Perbandingan uang masuk dan pengeluaran per hari (7 hari).",
  "2minggu": "Perbandingan uang masuk dan pengeluaran 2 minggu (14 hari).",
  bulan: "Perbandingan uang masuk dan pengeluaran per bulan (6 bulan).",
  tahun: "Perbandingan uang masuk dan pengeluaran per tahun (5 tahun).",
};

export function FinanceChart({
  transactions,
  showLink = true,
}: {
  transactions: FinanceChartTransaction[];
  showLink?: boolean;
}) {
  const [period, setPeriod] = useState<PeriodMode>("bulan");

  const buckets = useMemo(
    () => buildBuckets(transactions, period),
    [transactions, period]
  );

  const totalMasuk = buckets.reduce((sum, b) => sum + b.masuk, 0);
  const totalKeluar = buckets.reduce((sum, b) => sum + b.keluar, 0);
  const sisaBersih = totalMasuk - totalKeluar;
  const hasData = transactions.length > 0;
  const maxVal = Math.max(1, ...buckets.flatMap((b) => [b.masuk, b.keluar]));

  return (
    <section
      aria-label="Grafik arus kas keuangan event"
      className="rounded-2xl border border-border bg-surface p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)] sm:p-7"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 lg:flex-row lg:items-center">
        <div>
          <h2 className="text-lg font-bold text-ink">Grafik Arus Kas Event</h2>
          <p className="text-xs text-ink-muted">{PERIOD_SUBTITLE[period]}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-accent"
            />
            Uang Masuk
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-tertiary"
            />
            Pengeluaran
          </span>

          <div className="relative">
            <label htmlFor="finance-chart-period" className="sr-only">
              Filter periode grafik
            </label>
            <select
              id="finance-chart-period"
              value={period}
              suppressHydrationWarning
              onChange={(e) => setPeriod(e.target.value as PeriodMode)}
              className="h-9 cursor-pointer appearance-none rounded-xl border border-border bg-bg/70 pl-3 pr-8 text-xs font-semibold text-ink transition-colors hover:border-brand/40 focus:border-brand focus:bg-surface"
            >
              <option value="hari">Per Hari (7 Hari)</option>
              <option value="2minggu">2 Minggu (14 Hari)</option>
              <option value="bulan">Per Bulan</option>
              <option value="tahun">Per Tahun</option>
            </select>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </div>

          {showLink && (
            <Link
              href="/admin/keuangan"
              className="font-semibold text-brand hover:text-brand-hover"
            >
              Detail Keuangan &rarr;
            </Link>
          )}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-bg/60 px-5 py-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            Total Uang Masuk (+)
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-success-ink">
            {formatRupiah(totalMasuk)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-bg/60 px-5 py-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            Total Pengeluaran (&minus;)
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-danger-ink">
            {formatRupiah(totalKeluar)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-bg/60 px-5 py-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            Sisa / Laba Bersih
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-ink">
            {formatRupiah(sisaBersih)}
          </p>
        </div>
      </div>

      {!hasData ? (
        <div className="mt-6 flex min-h-56 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-bg/40 px-4 py-10 text-center">
          <p className="text-sm font-semibold text-ink">
            Belum ada data transaksi untuk ditampilkan di grafik
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Catat uang masuk atau pengeluaran event untuk melihat perbandingan
            arus kas.
          </p>
        </div>
      ) : (
        <div className="mt-7 w-full overflow-x-auto">
          <div className="flex min-w-[520px] gap-3">
            <div className="flex h-64 w-12 shrink-0 flex-col justify-between pb-7 text-right text-[11px] font-medium tabular-nums text-ink-muted">
              <span>{formatCompactRupiah(maxVal)}</span>
              <span>{formatCompactRupiah(maxVal / 2)}</span>
              <span>0</span>
            </div>

            <div className="relative flex-1">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-7 top-0 flex flex-col justify-between"
              >
                <div className="border-t border-dashed border-border" />
                <div className="border-t border-dashed border-border" />
                <div className="border-t border-border" />
              </div>

              <div
                style={{
                  gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))`,
                }}
                className="relative z-10 grid h-64 gap-1.5 sm:gap-3"
              >
                {buckets.map((bucket) => {
                  const pctMasuk = Math.round((bucket.masuk / maxVal) * 100);
                  const pctKeluar = Math.round((bucket.keluar / maxVal) * 100);
                  const barWidthClass =
                    period === "2minggu" ? "w-2.5 sm:w-4" : "w-5 sm:w-8";

                  return (
                    <div
                      key={bucket.key}
                      className="flex h-full flex-col items-center"
                    >
                      <div className="flex w-full flex-1 items-end justify-center gap-1 pt-5">
                        <div className="flex h-full flex-col items-center justify-end">
                          {bucket.masuk > 0 && (
                            <span className="mb-1 text-[10px] font-semibold tabular-nums text-brand">
                              {formatCompactRupiah(bucket.masuk)}
                            </span>
                          )}
                          <div
                            title={`${bucket.label} — Uang Masuk: ${formatRupiah(bucket.masuk)}`}
                            style={{
                              height:
                                bucket.masuk > 0
                                  ? `${Math.max(pctMasuk, 6)}%`
                                  : "2px",
                            }}
                            className={`${barWidthClass} rounded-t-md transition-all duration-200 ${
                              bucket.masuk > 0
                                ? "bg-accent hover:bg-accent-hover"
                                : "bg-border/60"
                            }`}
                          />
                        </div>

                        <div className="flex h-full flex-col items-center justify-end">
                          {bucket.keluar > 0 && (
                            <span className="mb-1 text-[10px] font-semibold tabular-nums text-warning-ink">
                              {formatCompactRupiah(bucket.keluar)}
                            </span>
                          )}
                          <div
                            title={`${bucket.label} — Pengeluaran: ${formatRupiah(bucket.keluar)}`}
                            style={{
                              height:
                                bucket.keluar > 0
                                  ? `${Math.max(pctKeluar, 6)}%`
                                  : "2px",
                            }}
                            className={`${barWidthClass} rounded-t-md transition-all duration-200 ${
                              bucket.keluar > 0
                                ? "bg-tertiary hover:opacity-90"
                                : "bg-border/60"
                            }`}
                          />
                        </div>
                      </div>

                      <span className="mt-2 truncate text-[11px] font-medium text-ink-muted">
                        {bucket.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
