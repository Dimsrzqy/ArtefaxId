import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { FinanceChart } from "@/components/admin/finance-chart";
import { Pagination, paginateList } from "@/components/ui/pagination";
import { AdminPageHero } from "@/components/admin/page-hero";
import { TableToolbar } from "@/components/admin/table-toolbar";

interface TransactionRow {
  id: string;
  type: "masuk" | "keluar";
  category: string;
  description: string;
  amount: number;
  transaction_date: string;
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

  const { data, error } = await supabase
    .from("event_transactions")
    .select("id, type, category, description, amount, transaction_date")
    .order("transaction_date", { ascending: false })
    .returns<TransactionRow[]>();

  if (error) {
    return (
      <StatePanel
        variant="error"
        title="Gagal memuat data keuangan"
        description={error.message}
      />
    );
  }

  const allTransactions = data ?? [];
  const incomeCount = allTransactions.filter((t) => t.type === "masuk").length;
  const expenseCount = allTransactions.filter((t) => t.type === "keluar").length;

  const filtered = allTransactions.filter((trx) => {
    const matchType = typeFilter === "all" || trx.type === typeFilter;
    const matchQuery =
      !query ||
      trx.description.toLowerCase().includes(query) ||
      trx.category.toLowerCase().includes(query);
    return matchType && matchQuery;
  });

  const { pagedItems, currentPage, totalItems } = paginateList(
    filtered,
    resolvedParams.page,
    15
  );

  return (
    <div className="space-y-6">
      <AdminPageHero
        section="Keuangan • Khusus Admin"
        title="Keuangan Event & RAB"
        description="Catatan uang masuk dari event serta pengeluaran seperti gaji karyawan, transportasi, dan biaya operasional."
        icon={
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
            <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
          </svg>
        }
      />

      <FinanceChart transactions={allTransactions} showLink={false} />

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <TableToolbar
          basePath="/admin/keuangan"
          searchPlaceholder="Cari kategori atau deskripsi transaksi..."
          currentQuery={resolvedParams.q ?? ""}
          currentFilter={typeFilter}
          filterParamName="type"
          filters={[
            { value: "all", label: "Semua", count: allTransactions.length },
            { value: "masuk", label: "Uang Masuk", count: incomeCount },
            { value: "keluar", label: "Pengeluaran", count: expenseCount },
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
            <div className="hidden grid-cols-[150px_110px_1fr_160px] gap-4 border-b border-border bg-surface-muted/80 px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted sm:grid">
              <span>Kategori</span>
              <span>Tanggal</span>
              <span>Deskripsi</span>
              <span className="text-right">Nominal</span>
            </div>
            <ul className="divide-y divide-border">
              {pagedItems.map((trx) => {
                const isIncome = trx.type === "masuk";
                return (
                  <li
                    key={trx.id}
                    className="grid grid-cols-1 gap-2 px-5 py-4 transition-colors duration-150 hover:bg-surface-muted/40 sm:grid-cols-[150px_110px_1fr_160px] sm:items-center sm:gap-4"
                  >
                    <div>
                      <StatusBadge tone={isIncome ? "success" : "danger"}>
                        {isIncome ? "Uang Masuk" : trx.category}
                      </StatusBadge>
                    </div>
                    <span className="text-xs tabular-nums text-ink-muted">
                      {trx.transaction_date}
                    </span>
                    <p className="text-sm font-medium text-ink">
                      {trx.description}
                    </p>
                    <p
                      className={`text-sm font-semibold tabular-nums sm:text-right ${
                        isIncome ? "text-success-ink" : "text-danger-ink"
                      }`}
                    >
                      {isIncome ? "+" : "-"} {formatRupiah(Number(trx.amount))}
                    </p>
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
