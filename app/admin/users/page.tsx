import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentSession } from "@/lib/supabase/auth";
import { deleteUserAction } from "@/app/actions/users";
import { StatusBadge } from "@/components/ui/status-badge";
import { StatePanel } from "@/components/ui/state-panel";
import { Pagination, paginateList } from "@/components/ui/pagination";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import { AdminPageHero } from "@/components/admin/page-hero";
import { TableToolbar } from "@/components/admin/table-toolbar";
import { EditUserModal } from "@/components/admin/edit-user-modal";

interface UserRow {
  id: string;
  full_name: string;
  whatsapp_number: string;
  role: "admin" | "karyawan";
  status: "menunggu" | "aktif" | "nonaktif";
  created_at: string;
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string; page?: string; role?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const searchQuery = resolvedParams.q?.trim().toLowerCase() ?? "";
  const roleFilter = resolvedParams.role ?? "all";

  const { user: currentUser, profile } = await getCurrentSession();
  if (!currentUser || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return null;
  }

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
    .from("profiles")
    .select("id, full_name, whatsapp_number, role, status, created_at")
    .order("created_at", { ascending: false })
    .returns<UserRow[]>();

  if (error) {
    return (
      <StatePanel
        variant="error"
        title="Gagal memuat daftar user"
        description={error.message}
      />
    );
  }

  const allUsers = data ?? [];
  const adminCount = allUsers.filter((u) => u.role === "admin").length;
  const karyawanCount = allUsers.filter((u) => u.role === "karyawan").length;
  const pendingCount = allUsers.filter((u) => u.status === "menunggu").length;

  const users = allUsers.filter((u) => {
    const matchRole = roleFilter === "all" || u.role === roleFilter;
    const matchQuery =
      !searchQuery ||
      u.full_name.toLowerCase().includes(searchQuery) ||
      u.whatsapp_number.toLowerCase().includes(searchQuery);
    return matchRole && matchQuery;
  });

  const { pagedItems, currentPage, totalItems } = paginateList(
    users,
    resolvedParams.page,
    15
  );

  return (
    <div className="space-y-6">
      <AdminPageHero
        section="Tim & Klien"
        title="Kelola User & Role"
        description="Lihat seluruh akun terdaftar dan atur hak akses (Admin atau Karyawan) serta status aktifnya."
        icon={
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        }
        stats={[
          { label: "Total Akun", value: allUsers.length, hint: "Semua pengguna terdaftar", tone: "brand" },
          { label: "Admin", value: adminCount, hint: "Akses penuh operasional", tone: "accent" },
          { label: "Karyawan", value: karyawanCount, hint: "Akses jadwal & inventori", tone: "success" },
          { label: "Menunggu Aktivasi", value: pendingCount, hint: "Belum disetujui", tone: "warning" },
        ]}
      />

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <TableToolbar
          basePath="/admin/users"
          searchPlaceholder="Cari nama atau nomor WA..."
          currentQuery={resolvedParams.q ?? ""}
          currentFilter={roleFilter}
          filterParamName="role"
          filters={[
            { value: "all", label: "Semua", count: allUsers.length },
            { value: "admin", label: "Admin", count: adminCount },
            { value: "karyawan", label: "Karyawan", count: karyawanCount },
          ]}
        />

        {users.length === 0 ? (
          <div className="p-6">
            <StatePanel
              variant="empty"
              title={
                allUsers.length === 0
                  ? "Belum ada user terdaftar"
                  : "Tidak ada user yang sesuai filter"
              }
              description={
                allUsers.length === 0
                  ? "Akun yang mendaftar melalui halaman Daftar Karyawan akan muncul di sini."
                  : "Coba ubah filter role atau kata kunci pencarian Anda."
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[1.5fr_1fr_120px_116px] gap-4 border-b border-border bg-surface-muted/80 px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted lg:grid">
              <span>Nama &amp; WhatsApp</span>
              <span>Status Saat Ini</span>
              <span>Role</span>
              <span className="text-right">Aksi</span>
            </div>

            <ul className="divide-y divide-border">
              {pagedItems.map((row) => {
                const isSelf = currentUser?.id === row.id;
                const statusTone =
                  row.status === "aktif"
                    ? "success"
                    : row.status === "menunggu"
                      ? "warning"
                      : "danger";
                const statusLabel =
                  row.status === "aktif"
                    ? "Aktif"
                    : row.status === "menunggu"
                      ? "Menunggu"
                      : "Nonaktif";

                return (
                  <li
                    key={row.id}
                    className="grid grid-cols-1 gap-3 px-5 py-4 transition-colors duration-150 hover:bg-surface-muted/40 lg:grid-cols-[1.5fr_1fr_120px_116px] lg:items-center lg:gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand/20 bg-brand/10 text-xs font-bold text-brand"
                      >
                        {row.full_name.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-ink">
                            {row.full_name}
                          </p>
                          {isSelf && (
                            <StatusBadge tone="neutral">Akun Anda</StatusBadge>
                          )}
                        </div>
                        <p className="text-xs tabular-nums text-ink-muted">
                          WA: {row.whatsapp_number}
                        </p>
                      </div>
                    </div>

                    <div>
                      <StatusBadge tone={statusTone}>{statusLabel}</StatusBadge>
                    </div>

                    <div>
                      <StatusBadge
                        tone={row.role === "admin" ? "neutral" : "warning"}
                      >
                        {row.role === "admin" ? "Admin" : "Karyawan"}
                      </StatusBadge>
                    </div>

                    <div className="flex items-center justify-start gap-2 lg:justify-end">
                      <EditUserModal user={row} disabled={isSelf} />
                      <ConfirmActionButton
                        action={deleteUserAction}
                        hiddenFields={{ user_id: row.id }}
                        disabled={isSelf}
                        title="Hapus Akun User?"
                        description={`Akun "${row.full_name}" akan dihapus permanen dari User, Karyawan, dan Authentication.`}
                        confirmLabel="Ya, Hapus"
                        tone="danger"
                        triggerAriaLabel={`Hapus user ${row.full_name}`}
                        triggerTitle={isSelf ? "Akun sendiri dikunci" : "Hapus"}
                        triggerClassName="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-danger-ink/25 bg-surface text-danger-ink transition-colors duration-150 hover:bg-danger-bg/60 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 6h18" />
                          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                        </svg>
                      </ConfirmActionButton>
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pagination
              totalItems={totalItems}
              currentPage={currentPage}
              pageSize={15}
              basePath="/admin/users"
              extraParams={{ q: resolvedParams.q, role: resolvedParams.role }}
            />
          </>
        )}
      </div>
    </div>
  );
}
