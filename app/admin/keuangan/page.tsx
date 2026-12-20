import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { Pagination, paginateList } from "@/components/ui/pagination";
import { AdminPageHero } from "@/components/admin/page-hero";
import { ExportButtons } from "@/components/admin/export-buttons";
import { PelunasanModal } from "@/components/admin/pelunasan-modal";
import { TableToolbar } from "@/components/admin/table-toolbar";

interface TransactionRow {
  id: string;
  event_id: string | null;
  type: "masuk" | "keluar";
  category: string;
  description: string;
  amount: number;
  transaction_date: string;
  created_at: string;
  event_title?: string | null;
}

interface DisplayFinanceEntry {
  key: string;
  type: "masuk" | "keluar";
  eventId: string | null;
  eventTitle: string | null;
  badgeLabel: string;
  badgeTone: "success" | "warning" | "danger";
  transactionDate: string;
  latestCreatedAt: string;
  description: string;
  subDescription: string | null;
  amount: number;
  canSettle: boolean;
  dpAmount: number;
  searchableText: string;
}

function formatBadgeCategory(category: string): string {
  const lower = category.toLowerCase();
  if (lower.includes("beli alat")) return "Beli Alat";
  if (lower.includes("gaji karyawan")) return "Gaji Karyawan";
  return category;
}

function isDpText(category: string, description: string): boolean {
  const text = `${category} ${description}`.toLowerCase();
  if (text.includes("pelunasan") || text.includes("lunas")) return false;
  return (
    text.includes("dp") ||
    text.includes("uang muka") ||
    text.includes("pembayaran awal")
  );
}

function isPelunasanText(category: string, description: string): boolean {
  const text = `${category} ${description}`.toLowerCase();
  return text.includes("pelunasan") || text.includes("lunas");
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default async function AdminKeuanganPage({
  searchParams,
}: {
  searchParams?: Promise<{ page?: string; q?: string; type?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const query = resolvedParams.q?.trim().toLowerCase() ?? "";
  const typeFilter = resolvedParams.type ?? "all";

  const supabase = createAdminClient() ?? (await createClient());

  if (!supabase) {
    return (
      <StatePanel
        variant="error"
        title="Supabase belum terhubung"
        description="Lengkapi konfigurasi Supabase di .env.local."
      />
    );
  }

  const [trxRes, eventsRes] = await Promise.all([
    supabase
      .from("event_transactions")
      .select(
        "id, event_id, type, category, description, amount, transaction_date, created_at"
      )
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .returns<TransactionRow[]>(),
    supabase
      .from("events")
      .select("id, title")
      .returns<{ id: string; title: string }[]>(),
  ]);

  if (trxRes.error) {
    return (
      <StatePanel
        variant="error"
        title="Gagal memuat data keuangan"
        description={trxRes.error.message}
      />
    );
  }

  const eventTitleMap = new Map(
    (eventsRes.data ?? []).map((ev) => [ev.id, ev.title])
  );

  const allTransactions: TransactionRow[] = (trxRes.data ?? []).map((trx) => ({
    ...trx,
    event_title: trx.event_id ? (eventTitleMap.get(trx.event_id) ?? null) : null,
  }));

  const incomeCount = allTransactions.filter((t) => t.type === "masuk").length;
  const expenseCount = allTransactions.filter((t) => t.type === "keluar").length;

  const eventIncomeGroups = new Map<string, TransactionRow[]>();
  const singleEntries: DisplayFinanceEntry[] = [];

  for (const trx of allTransactions) {
    if (trx.type === "masuk" && trx.event_id) {
      const list = eventIncomeGroups.get(trx.event_id) ?? [];
      list.push(trx);
      eventIncomeGroups.set(trx.event_id, list);
      continue;
    }

    const isIncome = trx.type === "masuk";
    const isDp = isIncome && isDpText(trx.category, trx.description);
    const isPaid = isIncome && isPelunasanText(trx.category, trx.description);
    singleEntries.push({
      key: `trx:${trx.id}`,
      type: trx.type,
      eventId: trx.event_id,
      eventTitle: trx.event_title ?? null,
      badgeLabel: isIncome
        ? isPaid
          ? "Lunas"
          : isDp
            ? "DP"
            : "Uang Masuk"
        : formatBadgeCategory(trx.category),
      badgeTone: isIncome ? (isDp ? "warning" : "success") : "danger",
      transactionDate: trx.transaction_date,
      latestCreatedAt: trx.created_at,
      description: trx.description,
      subDescription: trx.event_title ? `Event: ${trx.event_title}` : null,
      amount: Number(trx.amount),
      canSettle: false,
      dpAmount: 0,
      searchableText: [
        trx.description,
        trx.category,
        trx.event_title ?? "",
      ]
        .join(" ")
        .toLowerCase(),
    });
  }

  const groupedEventEntries: DisplayFinanceEntry[] = Array.from(
    eventIncomeGroups.entries()
  ).map(([eventId, rows]) => {
    const eventTitle = rows[0]?.event_title ?? "Event";
    const totalAmount = rows.reduce((sum, r) => sum + Number(r.amount), 0);
    const latestDate = rows.reduce(
      (max, r) => (r.transaction_date > max ? r.transaction_date : max),
      rows[0].transaction_date
    );
    const latestCreatedAt = rows.reduce(
      (max, r) => (r.created_at > max ? r.created_at : max),
      rows[0].created_at
    );

    const dpRows = rows.filter((r) => isDpText(r.category, r.description));
    const pelunasanRows = rows.filter((r) =>
      isPelunasanText(r.category, r.description)
    );
    const dpAmount = dpRows.reduce((sum, r) => sum + Number(r.amount), 0);
    const pelunasanAmount = pelunasanRows.reduce(
      (sum, r) => sum + Number(r.amount),
      0
    );

    const hasDp = dpRows.length > 0;
    const hasPelunasan = pelunasanRows.length > 0;

    let badgeLabel = "Uang Masuk";
    let badgeTone: "success" | "warning" = "success";
    let canSettle = false;

    if (hasDp && hasPelunasan) {
      badgeLabel = "Lunas";
      badgeTone = "success";
      canSettle = false;
    } else if (hasDp && !hasPelunasan) {
      badgeLabel = "DP";
      badgeTone = "warning";
      canSettle = true;
    } else if (hasPelunasan) {
      badgeLabel = "Lunas";
      badgeTone = "success";
    }

    let subDescription =
      rows.length === 1
        ? rows[0].description
        : `${rows.length} pembayaran masuk`;
    if (hasDp && hasPelunasan) {
      subDescription = `DP ${formatRupiah(dpAmount)} + Pelunasan ${formatRupiah(pelunasanAmount)}`;
    } else if (hasDp) {
      subDescription = `${rows[0].description} • Menunggu pelunasan`;
    }

    return {
      key: `event-income:${eventId}`,
      type: "masuk",
      eventId,
      eventTitle,
      badgeLabel,
      badgeTone,
      transactionDate: latestDate,
      latestCreatedAt,
      description: `Event: ${eventTitle}`,
      subDescription,
      amount: totalAmount,
      canSettle,
      dpAmount,
      searchableText: [
        eventTitle,
        badgeLabel,
        ...rows.map((r) => `${r.category} ${r.description}`),
      ]
        .join(" ")
        .toLowerCase(),
    };
  });

  const combinedEntries = [...groupedEventEntries, ...singleEntries].sort(
    (a, b) => {
      if (a.canSettle !== b.canSettle) {
        return a.canSettle ? -1 : 1;
      }
      if (b.transactionDate !== a.transactionDate) {
        return b.transactionDate > a.transactionDate ? 1 : -1;
      }
      return b.latestCreatedAt.localeCompare(a.latestCreatedAt);
    }
  );

  const filtered = combinedEntries.filter((entry) => {
    const matchType = typeFilter === "all" || entry.type === typeFilter;
    const matchQuery = !query || entry.searchableText.includes(query);
    return matchType && matchQuery;
  });

  const incomeEntryCount = combinedEntries.filter(
    (e) => e.type === "masuk"
  ).length;
  const expenseEntryCount = combinedEntries.filter(
    (e) => e.type === "keluar"
  ).length;

  const { pagedItems, currentPage, totalItems } = paginateList(
    filtered,
    resolvedParams.page,
    15
  );

  const totalFilteredIncome = filtered
    .filter((t) => t.type === "masuk")
    .reduce((sum, t) => sum + t.amount, 0);
  const totalFilteredExpense = filtered
    .filter((t) => t.type === "keluar")
    .reduce((sum, t) => sum + t.amount, 0);
  const netFilteredBalance = totalFilteredIncome - totalFilteredExpense;

  const exportRows = filtered.map((entry, idx) => [
    idx + 1,
    entry.transactionDate,
    entry.type === "masuk" ? "Uang Masuk" : "Pengeluaran",
    entry.badgeLabel,
    entry.subDescription
      ? `${entry.description} (${entry.subDescription})`
      : entry.description,
    `${entry.type === "masuk" ? "+" : "-"} ${formatRupiah(entry.amount)}`,
  ]);

  const totalAllIncome = allTransactions
    .filter((t) => t.type === "masuk")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const totalAllExpense = allTransactions
    .filter((t) => t.type === "keluar")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const netAllBalance = totalAllIncome - totalAllExpense;

  return (
    <div className="space-y-6">
      <AdminPageHero
        section="Keuangan • Khusus Admin"
        title="Keuangan Event & RAB"
        description="Catatan uang masuk dari event serta pengeluaran seperti gaji karyawan, transportasi, dan biaya operasional."
        stats={[
          {
            label: "Total Uang Masuk",
            value: formatRupiah(totalAllIncome),
            hint: `${incomeCount} transaksi masuk`,
            tone: "success",
          },
          {
            label: "Total Pengeluaran",
            value: formatRupiah(totalAllExpense),
            hint: `${expenseCount} transaksi keluar`,
            tone: "danger",
          },
          {
            label: "Sisa / Laba Bersih",
            value: formatRupiah(netAllBalance),
            hint: "Selisih masuk & keluar",
            tone: netAllBalance < 0 ? "danger" : "brand",
          },
        ]}
        rightSlot={
          <ExportButtons
            title="Laporan Keuangan Event & RAB"
            subtitle={
              typeFilter === "all"
                ? "Semua transaksi (uang masuk & pengeluaran)"
                : `Filter tipe: ${typeFilter === "masuk" ? "Uang Masuk" : "Pengeluaran"}`
            }
            filename={`laporan-keuangan-rab-${new Date().toISOString().slice(0, 10)}`}
            columns={[
              { label: "No", align: "center" },
              { label: "Tanggal" },
              { label: "Tipe" },
              { label: "Kategori / Status" },
              { label: "Deskripsi" },
              { label: "Nominal", align: "right" },
            ]}
            rows={exportRows}
            summaryRows={[
              {
                label: "Total Uang Masuk",
                value: formatRupiah(totalFilteredIncome),
              },
              {
                label: "Total Pengeluaran",
                value: formatRupiah(totalFilteredExpense),
              },
              {
                label: "Laba Bersih",
                value: formatRupiah(netFilteredBalance),
              },
            ]}
          />
        }
        icon={
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
            <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
          </svg>
        }
      />

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <TableToolbar
          basePath="/admin/keuangan"
          searchPlaceholder="Cari kategori, event, atau deskripsi transaksi..."
          currentQuery={resolvedParams.q ?? ""}
          currentFilter={typeFilter}
          filterParamName="type"
          filters={[
            { value: "all", label: "Semua", count: combinedEntries.length },
            { value: "masuk", label: "Uang Masuk", count: incomeEntryCount },
            { value: "keluar", label: "Pengeluaran", count: expenseEntryCount },
          ]}
        />

        {filtered.length === 0 ? (
          <div className="p-6">
            <StatePanel
              variant="empty"
              title={
                allTransactions.length === 0
                  ? "Belum ada transaksi keuangan event"
                  : "Tidak ada transaksi yang sesuai filter"
              }
              description={
                allTransactions.length === 0
                  ? "Transaksi uang masuk event serta potongan gaji karyawan, transportasi, dan biaya operasional lainnya akan tercatat di sini."
                  : "Coba ubah filter tipe transaksi atau kata kunci pencarian Anda."
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[165px_110px_1fr_165px_110px] gap-4 border-b border-border bg-surface-muted/80 px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted lg:grid">
              <span>Kategori / Status</span>
              <span>Tanggal</span>
              <span>Deskripsi</span>
              <span className="text-right">Nominal</span>
              <span className="text-right">Aksi</span>
            </div>
            <ul className="divide-y divide-border">
              {pagedItems.map((entry) => {
                const isIncome = entry.type === "masuk";
                return (
                  <li
                    key={entry.key}
                    className="grid grid-cols-1 gap-2 px-5 py-4 transition-colors duration-150 hover:bg-surface-muted/40 lg:grid-cols-[165px_110px_1fr_165px_110px] lg:items-center lg:gap-4"
                  >
                    <div>
                      <StatusBadge tone={entry.badgeTone}>
                        {entry.badgeLabel}
                      </StatusBadge>
                    </div>
                    <span className="text-xs tabular-nums text-ink-muted">
                      {entry.transactionDate}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">
                        {entry.description}
                      </p>
                      {entry.subDescription && (
                        <p className="text-xs text-ink-muted">
                          {entry.subDescription}
                        </p>
                      )}
                    </div>
                    <p
                      className={`text-sm font-semibold tabular-nums lg:text-right ${
                        isIncome ? "text-success-ink" : "text-danger-ink"
                      }`}
                    >
                      {isIncome ? "+" : "-"} {formatRupiah(entry.amount)}
                    </p>
                    <div className="flex lg:justify-end">
                      {entry.canSettle && entry.eventId ? (
                        <PelunasanModal
                          eventId={entry.eventId}
                          eventTitle={entry.eventTitle}
                          sourceDescription={entry.description}
                          dpAmountFormatted={formatRupiah(entry.dpAmount)}
                        />
                      ) : (
                        <span className="text-xs text-ink-muted">-</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pagination
              totalItems={totalItems}
              currentPage={currentPage}
              pageSize={15}
              basePath="/admin/keuangan"
              extraParams={{ q: resolvedParams.q, type: resolvedParams.type }}
            />
          </>
        )}
      </div>
    </div>
  );
}
