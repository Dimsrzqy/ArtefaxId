import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { Pagination, paginateList } from "@/components/ui/pagination";
import { AdminPageHero } from "@/components/admin/page-hero";
import { TableToolbar } from "@/components/admin/table-toolbar";

interface NotificationRow {
  id: string;
  target_number: string;
  message: string;
  status: "antre" | "terkirim" | "gagal";
  error_message: string | null;
  created_at: string;
}

export default async function AdminWhatsappPage({
  searchParams,
}: {
  searchParams?: Promise<{ page?: string; q?: string; status?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const query = resolvedParams.q?.trim().toLowerCase() ?? "";
  const statusFilter = resolvedParams.status ?? "all";

  const isTokenConfigured = Boolean(process.env.FONNTE_TOKEN?.trim());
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
    .from("notifications")
    .select("id, target_number, message, status, error_message, created_at")
    .order("created_at", { ascending: false })
    .returns<NotificationRow[]>();

  if (error) {
    return (
      <StatePanel
        variant="error"
        title="Gagal memuat log notifikasi WhatsApp"
        description={error.message}
      />
    );
  }

  const allLogs = data ?? [];
  const sentCount = allLogs.filter((l) => l.status === "terkirim").length;
  const failedCount = allLogs.filter((l) => l.status === "gagal").length;
  const queuedCount = allLogs.filter((l) => l.status === "antre").length;

  const filtered = allLogs.filter((log) => {
    const matchStatus = statusFilter === "all" || log.status === statusFilter;
    const matchQuery =
      !query ||
      log.target_number.toLowerCase().includes(query) ||
      log.message.toLowerCase().includes(query);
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
        section="Sistem"
        title="Pengaturan & Log WhatsApp"
        description="Status koneksi pengirim pesan otomatis dan riwayat pengiriman notifikasi penugasan ke karyawan."
        icon={
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
        }
        rightSlot={
          <StatusBadge tone={isTokenConfigured ? "success" : "danger"}>
            {isTokenConfigured ? "Terhubung (Fonnte)" : "Terputus"}
          </StatusBadge>
        }
        stats={[
          { label: "Total Pesan", value: allLogs.length, hint: "Semua log pengiriman", tone: "brand" },
          { label: "Terkirim", value: sentCount, hint: "Diterima layanan WA", tone: "success" },
          { label: "Antre", value: queuedCount, hint: "Menunggu pengiriman", tone: "warning" },
          { label: "Gagal", value: failedCount, hint: "Perlu kirim ulang", tone: "danger" },
        ]}
      />

      {!isTokenConfigured && (
        <div className="rounded-2xl border border-danger-ink/25 bg-danger-bg px-5 py-4 text-sm text-danger-ink">
          <strong className="font-semibold">FONNTE_TOKEN belum diisi</strong> di{" "}
          <code>.env.local</code>. Isi token layanan WhatsApp agar notifikasi
          penugasan terkirim otomatis.
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <TableToolbar
          basePath="/admin/whatsapp"
          searchPlaceholder="Cari nomor tujuan atau isi pesan..."
          currentQuery={resolvedParams.q ?? ""}
          currentFilter={statusFilter}
          filters={[
            { value: "all", label: "Semua", count: allLogs.length },
            { value: "terkirim", label: "Terkirim", count: sentCount },
            { value: "antre", label: "Antre", count: queuedCount },
            { value: "gagal", label: "Gagal", count: failedCount },
          ]}
        />

        {filtered.length === 0 ? (
          <div className="p-6">
            <StatePanel
              variant="empty"
              title={
                allLogs.length === 0
                  ? "Belum ada riwayat pengiriman WhatsApp"
                  : "Tidak ada log yang sesuai filter"
              }
              description={
                allLogs.length === 0
                  ? "Pesan penugasan event yang dikirim ke karyawan akan tercatat di sini beserta statusnya."
                  : "Coba ubah filter status atau kata kunci pencarian Anda."
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[150px_110px_1fr_160px] gap-4 border-b border-border bg-surface-muted/80 px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted sm:grid">
              <span>Nomor Tujuan</span>
              <span>Status</span>
              <span>Pesan</span>
              <span className="text-right">Waktu Kirim</span>
            </div>
            <ul className="divide-y divide-border">
              {pagedItems.map((log) => {
                const tone =
                  log.status === "terkirim"
                    ? "success"
                    : log.status === "gagal"
                      ? "danger"
                      : "warning";

                return (
                  <li
                    key={log.id}
                    className="grid grid-cols-1 gap-2 px-5 py-4 transition-colors duration-150 hover:bg-surface-muted/40 sm:grid-cols-[150px_110px_1fr_160px] sm:items-center sm:gap-4"
                  >
                    <span className="text-sm font-semibold tabular-nums text-ink">
                      {log.target_number}
                    </span>
                    <div>
                      <StatusBadge tone={tone}>{log.status}</StatusBadge>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs text-ink-muted">
                        {log.message}
                      </p>
                      {log.error_message && (
                        <p className="text-xs text-danger-ink">
                          Error: {log.error_message}
                        </p>
                      )}
                    </div>
                    <span className="text-xs tabular-nums text-ink-muted sm:text-right">
                      {new Date(log.created_at).toLocaleString("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Jakarta",
                      })}{" "}
                      WIB
                    </span>
                  </li>
                );
              })}
            </ul>
            <Pagination
              totalItems={totalItems}
              currentPage={currentPage}
              pageSize={15}
              basePath="/admin/whatsapp"
              extraParams={{ q: resolvedParams.q, status: resolvedParams.status }}
            />
          </>
        )}
      </div>
    </div>
  );
}
