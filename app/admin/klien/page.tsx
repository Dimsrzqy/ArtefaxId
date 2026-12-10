import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { Pagination, paginateList } from "@/components/ui/pagination";
import { AdminPageHero } from "@/components/admin/page-hero";
import { TableToolbar } from "@/components/admin/table-toolbar";

interface ClientRow {
  id: string;
  name: string;
  contact: string | null;
  address: string | null;
  is_active: boolean;
}

export default async function AdminKlienPage({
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

  const { data, error } = await supabase
    .from("clients")
    .select("id, name, contact, address, is_active")
    .order("name", { ascending: true })
    .returns<ClientRow[]>();

  if (error) {
    return (
      <StatePanel
        variant="error"
        title="Gagal memuat daftar klien"
        description={error.message}
      />
    );
  }

  const allClients = data ?? [];
  const activeCount = allClients.filter((c) => c.is_active).length;
  const inactiveCount = allClients.length - activeCount;

  const filtered = allClients.filter((c) => {
    const matchStatus =
      statusFilter === "all" ||
      (statusFilter === "aktif" && c.is_active) ||
      (statusFilter === "nonaktif" && !c.is_active);
    const matchQuery =
      !query ||
      c.name.toLowerCase().includes(query) ||
      (c.contact?.toLowerCase().includes(query) ?? false) ||
      (c.address?.toLowerCase().includes(query) ?? false);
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
        section="Tim & Klien"
        title="Daftar Klien"
        description="Kelola data klien perusahaan, kontak utama, dan alamat yang terhubung dengan event & invoice."
        icon={
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 21h18" />
            <path d="M5 21V7l8-4v18" />
            <path d="M19 21V11l-6-4" />
          </svg>
        }
        stats={[
          { label: "Total Klien", value: allClients.length, hint: "Perusahaan & mitra", tone: "brand" },
          { label: "Klien Aktif", value: activeCount, hint: "Tersedia untuk event", tone: "success" },
          { label: "Nonaktif", value: inactiveCount, hint: "Diarsipkan", tone: "danger" },
        ]}
      />

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <TableToolbar
          basePath="/admin/klien"
          searchPlaceholder="Cari nama klien, kontak, atau alamat..."
          currentQuery={resolvedParams.q ?? ""}
          currentFilter={statusFilter}
          filters={[
            { value: "all", label: "Semua", count: allClients.length },
            { value: "aktif", label: "Aktif", count: activeCount },
            { value: "nonaktif", label: "Nonaktif", count: inactiveCount },
          ]}
        />

        {filtered.length === 0 ? (
          <div className="p-6">
            <StatePanel
              variant="empty"
              title={
                allClients.length === 0
                  ? "Belum ada klien terdaftar"
                  : "Tidak ada klien yang sesuai filter"
              }
              description={
                allClients.length === 0
                  ? "Data klien yang ditambahkan untuk penagihan event dan invoice akan tampil di sini."
                  : "Coba ubah filter status atau kata kunci pencarian Anda."
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[1.3fr_1fr_1.4fr_100px] gap-4 border-b border-border bg-surface-muted/80 px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted md:grid">
              <span>Nama Klien</span>
              <span>Kontak</span>
              <span>Alamat</span>
              <span>Status</span>
            </div>
            <ul className="divide-y divide-border">
              {pagedItems.map((client) => (
                <li
                  key={client.id}
                  className="grid grid-cols-1 gap-2 px-5 py-4 transition-colors duration-150 hover:bg-surface-muted/40 md:grid-cols-[1.3fr_1fr_1.4fr_100px] md:items-center md:gap-4"
                >
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand/20 bg-brand/10 text-xs font-bold text-brand"
                    >
                      {client.name.slice(0, 2).toUpperCase()}
                    </span>
                    <p className="text-sm font-semibold text-ink">
                      {client.name}
                    </p>
                  </div>
                  <p className="text-xs tabular-nums text-ink-muted">
                    {client.contact ?? "-"}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {client.address ?? "-"}
                  </p>
                  <div>
                    <StatusBadge tone={client.is_active ? "success" : "danger"}>
                      {client.is_active ? "Aktif" : "Nonaktif"}
                    </StatusBadge>
                  </div>
                </li>
              ))}
            </ul>
            <Pagination
              totalItems={totalItems}
              currentPage={currentPage}
              pageSize={15}
              basePath="/admin/klien"
              extraParams={{ q: resolvedParams.q, status: resolvedParams.status }}
            />
          </>
        )}
      </div>
    </div>
  );
}
