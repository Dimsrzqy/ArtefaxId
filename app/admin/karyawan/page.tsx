import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentSession } from "@/lib/supabase/auth";
import { updateEmployeeStatusAction } from "@/app/actions/karyawan";
import { StatusBadge } from "@/components/ui/status-badge";
import { StatePanel } from "@/components/ui/state-panel";
import { Pagination, paginateList } from "@/components/ui/pagination";
import { AdminPageHero } from "@/components/admin/page-hero";
import { TableToolbar } from "@/components/admin/table-toolbar";
import { EditKaryawanModal } from "@/components/admin/edit-karyawan-modal";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";

interface EmployeeRow {
  id: string;
  full_name: string;
  whatsapp_number: string;
  status: "menunggu" | "aktif" | "nonaktif";
  created_at: string;
}

export default async function AdminKaryawanPage({
  searchParams,
}: {
  searchParams?: Promise<{ page?: string; q?: string; status?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const query = resolvedParams.q?.trim().toLowerCase() ?? "";
  const statusFilter = resolvedParams.status ?? "all";

  const { profile } = await getCurrentSession();
  if (!profile || profile.role !== "admin" || profile.status !== "aktif") {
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
    .select("id, full_name, whatsapp_number, status, created_at")
    .eq("role", "karyawan")
    .order("created_at", { ascending: false })
    .returns<EmployeeRow[]>();

  if (error) {
    return (
      <StatePanel
        variant="error"
        title="Gagal memuat daftar karyawan"
        description={error.message}
      />
    );
  }

  const allEmployees = data ?? [];
  const activeCount = allEmployees.filter((e) => e.status === "aktif").length;
  const pendingCount = allEmployees.filter((e) => e.status === "menunggu").length;
  const inactiveCount = allEmployees.filter((e) => e.status === "nonaktif").length;

  const filtered = allEmployees.filter((emp) => {
    const matchStatus = statusFilter === "all" || emp.status === statusFilter;
    const matchQuery =
      !query ||
      emp.full_name.toLowerCase().includes(query) ||
      emp.whatsapp_number.toLowerCase().includes(query);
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
        title="Kelola Karyawan"
        description="Setujui pendaftaran karyawan baru, pantau kontak WhatsApp, dan kelola status aktif akun tim."
        icon={
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        }
        stats={[
          { label: "Total Karyawan", value: allEmployees.length, hint: "Seluruh akun terdaftar", tone: "brand" },
          { label: "Karyawan Aktif", value: activeCount, hint: "Siap ditugaskan ke event", tone: "success" },
          { label: "Menunggu Persetujuan", value: pendingCount, hint: "Perlu verifikasi admin", tone: "warning" },
          { label: "Nonaktif", value: inactiveCount, hint: "Akses dihentikan", tone: "danger" },
        ]}
      />

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <TableToolbar
          basePath="/admin/karyawan"
          searchPlaceholder="Cari nama atau nomor WA..."
          currentQuery={resolvedParams.q ?? ""}
          currentFilter={statusFilter}
          filters={[
            { value: "all", label: "Semua", count: allEmployees.length },
            { value: "aktif", label: "Aktif", count: activeCount },
            { value: "menunggu", label: "Menunggu", count: pendingCount },
            { value: "nonaktif", label: "Nonaktif", count: inactiveCount },
          ]}
        />

        {filtered.length === 0 ? (
          <div className="p-6">
            <StatePanel
              variant="empty"
              title={
                allEmployees.length === 0
                  ? "Belum ada karyawan terdaftar"
                  : "Tidak ada karyawan yang sesuai filter"
              }
              description={
                allEmployees.length === 0
                  ? "Karyawan dapat mendaftar sendiri lewat halaman Daftar Karyawan. Setelah mendaftar, akun mereka akan muncul di sini untuk disetujui."
                  : "Coba ubah filter status atau kata kunci pencarian Anda."
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[1.5fr_1.1fr_140px_170px] gap-4 border-b border-border bg-surface-muted/80 px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted md:grid">
              <span>Nama Karyawan</span>
              <span>Nomor WhatsApp</span>
              <span>Status</span>
              <span className="text-right">Aksi</span>
            </div>

            <ul className="divide-y divide-border">
              {pagedItems.map((employee) => {
                const badgeTone =
                  employee.status === "aktif"
                    ? "success"
                    : employee.status === "menunggu"
                      ? "warning"
                      : "danger";
                const statusLabel =
                  employee.status === "aktif"
                    ? "Aktif"
                    : employee.status === "menunggu"
                      ? "Menunggu"
                      : "Nonaktif";

                return (
                  <li
                    key={employee.id}
                    className="grid grid-cols-1 gap-3 px-5 py-4 transition-colors duration-150 hover:bg-surface-muted/40 md:grid-cols-[1.5fr_1.1fr_140px_170px] md:items-center md:gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand/20 bg-brand/10 text-xs font-bold text-brand"
                      >
                        {employee.full_name.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {employee.full_name}
                        </p>
                        <p className="text-xs text-ink-muted">
                          Terdaftar{" "}
                          {new Date(employee.created_at).toLocaleDateString(
                            "id-ID",
                            {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                              timeZone: "Asia/Jakarta",
                            }
                          )}
                        </p>
                      </div>
                    </div>

                    <div>
                      <a
                        href={`https://wa.me/${employee.whatsapp_number}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-bg/70 px-2.5 py-1.5 text-xs font-medium tabular-nums text-ink transition-colors hover:border-brand/30 hover:bg-surface-muted"
                      >
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 text-success-ink" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                        </svg>
                        {employee.whatsapp_number}
                      </a>
                    </div>

                    <div>
                      <StatusBadge tone={badgeTone}>{statusLabel}</StatusBadge>
                    </div>

                    <div className="flex items-center justify-start gap-2 md:justify-end">
                      <EditKaryawanModal employee={employee} />
                      {employee.status !== "aktif" ? (
                        <ConfirmActionButton
                          action={updateEmployeeStatusAction}
                          hiddenFields={{
                            employee_id: employee.id,
                            status: "aktif",
                          }}
                          title={
                            employee.status === "menunggu"
                              ? "Setujui Pendaftaran?"
                              : "Aktifkan Karyawan?"
                          }
                          description={`Akun ${employee.full_name} akan diaktifkan dan dapat masuk ke Web Artefax.`}
                          confirmLabel="Ya, Aktifkan"
                          tone="brand"
                          triggerAriaLabel={`Aktifkan ${employee.full_name}`}
                          triggerTitle="Aktifkan"
                          triggerClassName="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-accent text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
                        >
                          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        </ConfirmActionButton>
                      ) : (
                        <ConfirmActionButton
                          action={updateEmployeeStatusAction}
                          hiddenFields={{
                            employee_id: employee.id,
                            status: "nonaktif",
                          }}
                          title="Nonaktifkan Karyawan?"
                          description={`Akun ${employee.full_name} tidak akan bisa masuk ke aplikasi hingga diaktifkan kembali.`}
                          confirmLabel="Ya, Nonaktifkan"
                          tone="danger"
                          triggerAriaLabel={`Nonaktifkan ${employee.full_name}`}
                          triggerTitle="Nonaktifkan"
                          triggerClassName="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-danger-ink/25 bg-surface text-danger-ink transition-colors duration-150 hover:bg-danger-bg/60"
                        >
                          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="4.93" x2="19.07" y1="4.93" y2="19.07" />
                          </svg>
                        </ConfirmActionButton>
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
              basePath="/admin/karyawan"
              extraParams={{ q: resolvedParams.q, status: resolvedParams.status }}
            />
          </>
        )}
      </div>
    </div>
  );
}
