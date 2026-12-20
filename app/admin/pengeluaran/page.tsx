import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteEventTransactionAction } from "@/app/actions/events";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { Pagination, paginateList } from "@/components/ui/pagination";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import { AdminPageHero } from "@/components/admin/page-hero";
import { ExportButtons } from "@/components/admin/export-buttons";
import { TableToolbar } from "@/components/admin/table-toolbar";
import { AddExpenseModal } from "@/components/admin/add-expense-modal";
import { EXPENSE_CATEGORIES } from "@/lib/expense-categories";

interface ExpenseRow {
  id: string;
  event_id: string | null;
  category: string;
  description: string;
  amount: number;
  transaction_date: string;
  event_title?: string | null;
}

function formatBadgeCategory(category: string): string {
  const lower = category.toLowerCase();
  if (lower.includes("beli alat")) return "Beli Alat";
  if (lower.includes("gaji karyawan")) return "Gaji Karyawan";
  return category;
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default async function AdminPengeluaranPage({
  searchParams,
}: {
  searchParams?: Promise<{ page?: string; q?: string; category?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const query = resolvedParams.q?.trim().toLowerCase() ?? "";
  const categoryFilter = resolvedParams.category ?? "all";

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

  const [expenseRes, eventsRes] = await Promise.all([
    supabase
      .from("event_transactions")
      .select("id, event_id, category, description, amount, transaction_date")
      .eq("type", "keluar")
      .order("transaction_date", { ascending: false })
      .returns<ExpenseRow[]>(),
    supabase
      .from("events")
      .select("id, title, starts_at, status")
      .order("starts_at", { ascending: false })
      .returns<
        {
          id: string;
          title: string;
          starts_at: string;
          status: "terjadwal" | "berlangsung" | "selesai" | "dibatalkan";
        }[]
      >(),
  ]);

  if (expenseRes.error) {
    return (
      <StatePanel
        variant="error"
        title="Gagal memuat data pengeluaran"
        description={expenseRes.error.message}
      />
    );
  }

  const eventList = eventsRes.data ?? [];
  const eventTitleMap = new Map(eventList.map((ev) => [ev.id, ev.title]));

  const allExpenses: ExpenseRow[] = (expenseRes.data ?? []).map((row) => ({
    ...row,
    event_title: row.event_id ? (eventTitleMap.get(row.event_id) ?? null) : null,
  }));

  const totalExpense = allExpenses.reduce((sum, r) => sum + Number(r.amount), 0);
  const salaryTotal = allExpenses
    .filter((r) => r.category.toLowerCase().includes("gaji"))
    .reduce((sum, r) => sum + Number(r.amount), 0);
  const rentBuyTotal = allExpenses
    .filter((r) => {
      const cat = r.category.toLowerCase();
      return cat.includes("sewa") || cat.includes("beli");
    })
    .reduce((sum, r) => sum + Number(r.amount), 0);
  const otherTotal = Math.max(totalExpense - salaryTotal - rentBuyTotal, 0);

  const filtered = allExpenses.filter((row) => {
    const matchCategory =
      categoryFilter === "all" || row.category === categoryFilter;
    const matchQuery =
      !query ||
      row.description.toLowerCase().includes(query) ||
      row.category.toLowerCase().includes(query) ||
      (row.event_title?.toLowerCase().includes(query) ?? false);
    return matchCategory && matchQuery;
  });

  const { pagedItems, currentPage, totalItems } = paginateList(
    filtered,
    resolvedParams.page,
    15
  );

  const filteredTotal = filtered.reduce((sum, r) => sum + Number(r.amount), 0);
  const exportRows = filtered.map((row, idx) => [
    idx + 1,
    row.transaction_date,
    row.category,
    row.event_title ?? "Umum (Non-Event)",
    row.description,
    `- ${formatRupiah(Number(row.amount))}`,
  ]);

  const eventIdsWithSalary = new Set(
    allExpenses
      .filter((r) => r.event_id && r.category.toLowerCase().includes("gaji"))
      .map((r) => r.event_id!)
  );

  const eventOptions = eventList.map((ev) => ({
    id: ev.id,
    title: ev.title,
    startsAt: ev.starts_at,
    status: ev.status,
    hasSalary: eventIdsWithSalary.has(ev.id),
  }));

  const filterOptions = [
    { value: "all", label: "Semua Kategori", count: allExpenses.length },
    ...EXPENSE_CATEGORIES.map((cat) => ({
      value: cat,
      label: cat,
      count: allExpenses.filter((r) => r.category === cat).length,
    })),
  ];

  return (
    <div className="space-y-6">
      <AdminPageHero
        section="Keuangan • Khusus Admin"
        title="Pengeluaran"
        description="Catat total gaji karyawan per event (tanpa input satu per satu), sewa alat, beli perlengkapan, transport, dan biaya lainnya."
        rightSlot={
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            <AddExpenseModal events={eventOptions} />
            <ExportButtons
              title="Laporan Pengeluaran Event"
              subtitle={
                categoryFilter === "all"
                  ? "Semua kategori pengeluaran"
                  : `Filter kategori: ${categoryFilter}`
              }
              filename={`laporan-pengeluaran-${new Date().toISOString().slice(0, 10)}`}
              columns={[
                { label: "No", align: "center" },
                { label: "Tanggal" },
                { label: "Kategori" },
                { label: "Event" },
                { label: "Deskripsi" },
                { label: "Nominal", align: "right" },
              ]}
              rows={exportRows}
              summaryRows={[
                { label: "Total Baris", value: String(filtered.length) },
                {
                  label: "Total Pengeluaran",
                  value: formatRupiah(filteredTotal),
                },
              ]}
            />
          </div>
        }
        icon={
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 19V5" />
            <path d="m5 12 7 7 7-7" />
          </svg>
        }
        stats={[
          {
            label: "Total Pengeluaran",
            value: formatRupiah(totalExpense),
            hint: `${allExpenses.length} transaksi keluar`,
            tone: "danger",
          },
          {
            label: "Gaji Karyawan",
            value: formatRupiah(salaryTotal),
            hint: "Total seluruh tim",
            tone: "warning",
          },
          {
            label: "Sewa & Beli",
            value: formatRupiah(rentBuyTotal),
            hint: "Alat & perlengkapan",
            tone: "brand",
          },
          {
            label: "Biaya Lainnya",
            value: formatRupiah(otherTotal),
            hint: "Transport, konsumsi, dll.",
            tone: "neutral",
          },
        ]}
      />

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <TableToolbar
          basePath="/admin/pengeluaran"
          searchPlaceholder="Cari deskripsi, kategori, atau nama event..."
          currentQuery={resolvedParams.q ?? ""}
          currentFilter={categoryFilter}
          filterParamName="category"
          filters={filterOptions}
        />

        {filtered.length === 0 ? (
          <div className="p-6">
            <StatePanel
              variant="empty"
              title={
                allExpenses.length === 0
                  ? "Belum ada pengeluaran tercatat"
                  : "Tidak ada pengeluaran yang sesuai filter"
              }
              description={
                allExpenses.length === 0
                  ? "Tekan Tambah Pengeluaran di kanan atas untuk mencatat total gaji karyawan, sewa alat, pembelian perlengkapan, atau biaya lainnya."
                  : "Coba ubah filter kategori atau kata kunci pencarian Anda."
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[170px_110px_1fr_160px_56px] gap-4 border-b border-border bg-surface-muted/80 px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted lg:grid">
              <span>Kategori</span>
              <span>Tanggal</span>
              <span>Event &amp; Deskripsi</span>
              <span className="text-right">Nominal</span>
              <span className="text-right">Aksi</span>
            </div>
            <ul className="divide-y divide-border">
              {pagedItems.map((row) => (
                <li
                  key={row.id}
                  className="grid grid-cols-1 gap-2 px-5 py-4 transition-colors duration-150 hover:bg-surface-muted/40 lg:grid-cols-[170px_110px_1fr_160px_56px] lg:items-center lg:gap-4"
                >
                  <div>
                    <StatusBadge
                      tone={
                        row.category.toLowerCase().includes("gaji")
                          ? "warning"
                          : "danger"
                      }
                    >
                      {formatBadgeCategory(row.category)}
                    </StatusBadge>
                  </div>
                  <span className="text-xs tabular-nums text-ink-muted">
                    {row.transaction_date}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {row.description}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {row.event_title
                        ? `Event: ${row.event_title}`
                        : "Umum (Non-Event)"}
                    </p>
                  </div>
                  <p className="text-sm font-semibold tabular-nums text-danger-ink lg:text-right">
                    - {formatRupiah(Number(row.amount))}
                  </p>
                  <div className="flex lg:justify-end">
                    <ConfirmActionButton
                      action={deleteEventTransactionAction}
                      hiddenFields={{
                        transaction_id: row.id,
                        event_id: row.event_id ?? "",
                      }}
                      title="Hapus Pengeluaran?"
                      description={`Catatan "${row.description}" sebesar ${formatRupiah(Number(row.amount))} akan dihapus permanen.`}
                      confirmLabel="Ya, Hapus"
                      tone="danger"
                      triggerAriaLabel={`Hapus pengeluaran ${row.description}`}
                      triggerTitle="Hapus Pengeluaran"
                      triggerClassName="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-danger-ink/25 bg-surface text-danger-ink transition-colors hover:bg-danger-bg/60"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="h-4 w-4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M3 6h18" />
                        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                      </svg>
                    </ConfirmActionButton>
                  </div>
                </li>
              ))}
            </ul>
            <Pagination
              totalItems={totalItems}
              currentPage={currentPage}
              pageSize={15}
              basePath="/admin/pengeluaran"
              extraParams={{
                q: resolvedParams.q,
                category: resolvedParams.category,
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}
