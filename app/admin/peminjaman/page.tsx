import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { Pagination, paginateList } from "@/components/ui/pagination";
import { AdminPageHero } from "@/components/admin/page-hero";
import { TableToolbar } from "@/components/admin/table-toolbar";

interface LoanRow {
  id: string;
  employee_id: string;
  qty: number;
  borrowed_at: string;
  returned_at: string | null;
  return_condition: "baik" | "rusak" | null;
  items: { code: string; name: string } | null;
  events: { title: string } | null;
}

interface ProfileName {
  id: string;
  full_name: string;
}

export default async function AdminPeminjamanPage({
  searchParams,
}: {
  searchParams?: Promise<{ page?: string; q?: string; status?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const query = resolvedParams.q?.trim().toLowerCase() ?? "";
  const statusFilter = resolvedParams.status ?? "all";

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

  const [loansRes, profilesRes] = await Promise.all([
    supabase
      .from("loans")
      .select(
        "id, employee_id, qty, borrowed_at, returned_at, return_condition, items (code, name), events (title)"
      )
      .order("borrowed_at", { ascending: false })
      .returns<LoanRow[]>(),
    supabase.from("profiles").select("id, full_name").returns<ProfileName[]>(),
  ]);

  if (loansRes.error) {
    return (
      <StatePanel
        variant="error"
        title="Gagal memuat data peminjaman"
        description={loansRes.error.message}
      />
    );
  }

  const nameMap = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p.full_name])
  );
  const allLoans = loansRes.data ?? [];
  const activeCount = allLoans.filter((l) => !l.returned_at).length;
  const returnedGoodCount = allLoans.filter(
    (l) => Boolean(l.returned_at) && l.return_condition !== "rusak"
  ).length;
  const returnedDamagedCount = allLoans.filter(
    (l) => Boolean(l.returned_at) && l.return_condition === "rusak"
  ).length;

  const filtered = allLoans.filter((loan) => {
    const isReturned = Boolean(loan.returned_at);
    const matchStatus =
      statusFilter === "all" ||
      (statusFilter === "dibawa" && !isReturned) ||
      (statusFilter === "kembali" && isReturned);
    const borrower = nameMap.get(loan.employee_id) ?? "";
    const matchQuery =
      !query ||
      borrower.toLowerCase().includes(query) ||
      (loan.items?.name.toLowerCase().includes(query) ?? false) ||
      (loan.events?.title.toLowerCase().includes(query) ?? false);
    return matchStatus && matchQuery;
  });

  const { pagedItems, currentPage, totalItems } = paginateList(
    filtered,
    resolvedParams.page,
    15
  );

  return (
    <div className="space-y-6">
      <AdminPageHero
        section="Operasional"
        title="Peminjaman & Pengembalian"
        description="Pantau barang inventori yang sedang dibawa karyawan dan riwayat kondisi pengembaliannya."
        icon={
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m7 16-4-4 4-4" />
            <path d="M3 12h14a4 4 0 0 1 0 8h-1" />
          </svg>
        }
        stats={[
          { label: "Total Catatan", value: allLoans.length, hint: "Seluruh riwayat bawa", tone: "brand" },
          { label: "Sedang Dibawa", value: activeCount, hint: "Belum dikembalikan", tone: "warning" },
          { label: "Kembali Baik", value: returnedGoodCount, hint: "Kondisi normal", tone: "success" },
          { label: "Kembali Rusak", value: returnedDamagedCount, hint: "Perlu tindak lanjut", tone: "danger" },
        ]}
      />

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <TableToolbar
          basePath="/admin/peminjaman"
          searchPlaceholder="Cari nama barang, peminjam, atau event..."
          currentQuery={resolvedParams.q ?? ""}
          currentFilter={statusFilter}
          filters={[
            { value: "all", label: "Semua", count: allLoans.length },
            { value: "dibawa", label: "Sedang Dibawa", count: activeCount },
            { value: "kembali", label: "Sudah Kembali", count: returnedGoodCount + returnedDamagedCount },
          ]}
        />

        {filtered.length === 0 ? (
          <div className="p-6">
            <StatePanel
              variant="empty"
              title={
                allLoans.length === 0
                  ? "Belum ada catatan peminjaman"
                  : "Tidak ada catatan yang sesuai filter"
              }
              description={
                allLoans.length === 0
                  ? "Peminjaman barang yang dicatat oleh karyawan atau admin akan tampil di sini."
                  : "Coba ubah filter status atau kata kunci pencarian Anda."
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[1.4fr_1fr_80px_1.1fr_130px] gap-4 border-b border-border bg-surface-muted/80 px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted lg:grid">
              <span>Barang &amp; Event</span>
              <span>Peminjam</span>
              <span>Jumlah</span>
              <span>Waktu Bawa (WIB)</span>
              <span>Status</span>
            </div>
            <ul className="divide-y divide-border">
              {pagedItems.map((loan) => {
                const isReturned = Boolean(loan.returned_at);
                const tone = !isReturned
                  ? "warning"
                  : loan.return_condition === "rusak"
                    ? "danger"
                    : "success";
                const label = !isReturned
                  ? "Dibawa"
                  : loan.return_condition === "rusak"
                    ? "Kembali (Rusak)"
                    : "Kembali (Baik)";

                return (
                  <li
                    key={loan.id}
                    className="grid grid-cols-1 gap-2 px-5 py-4 transition-colors duration-150 hover:bg-surface-muted/40 lg:grid-cols-[1.4fr_1fr_80px_1.1fr_130px] lg:items-center lg:gap-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        {loan.items?.name ?? "Barang Inventori"}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {loan.items?.code ?? "-"}
                        {loan.events?.title ? ` • ${loan.events.title}` : ""}
                      </p>
                    </div>
                    <p className="text-sm font-medium text-ink">
                      {nameMap.get(loan.employee_id) ?? "Karyawan"}
                    </p>
                    <p className="text-sm font-semibold tabular-nums text-ink">
                      {loan.qty}
                    </p>
                    <p className="text-xs tabular-nums text-ink-muted">
                      {new Date(loan.borrowed_at).toLocaleString("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Jakarta",
                      })}{" "}
                      WIB
                    </p>
                    <div>
                      <StatusBadge tone={tone}>{label}</StatusBadge>
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pagination
              totalItems={totalItems}
              currentPage={currentPage}
              pageSize={15}
              basePath="/admin/peminjaman"
              extraParams={{ q: resolvedParams.q, status: resolvedParams.status }}
            />
          </>
        )}
      </div>
    </div>
  );
}
