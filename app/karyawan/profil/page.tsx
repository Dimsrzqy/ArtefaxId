import { getCurrentSession } from "@/lib/supabase/auth";
import { logoutAction } from "@/app/actions/auth";
import { StatusBadge } from "@/components/ui/status-badge";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import { AdminPageHero } from "@/components/admin/page-hero";
import { AdminProfileForm } from "@/components/admin/profile-form";

export default async function KaryawanProfilPage() {
  const { user, profile } = await getCurrentSession();

  return (
    <div className="space-y-6">
      <AdminPageHero
        section="Akun"
        title="Profil Karyawan"
        description="Informasi akun aktif dan pengaturan nomor WhatsApp untuk notifikasi penugasan event."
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
            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="flex flex-col justify-between space-y-5 rounded-2xl border border-border bg-surface p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-ink">
                  {profile?.full_name ?? "Karyawan"}
                </h2>
                <p className="text-xs text-ink-muted">Ringkasan status akun</p>
              </div>
              <StatusBadge tone="success">Aktif</StatusBadge>
            </div>

            <dl className="divide-y divide-border text-sm">
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-ink-muted">Email</dt>
                <dd className="font-medium text-ink">{user?.email ?? "-"}</dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-ink-muted">Nomor WhatsApp</dt>
                <dd className="font-medium tabular-nums text-ink">
                  {profile?.whatsapp_number ?? "-"}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-ink-muted">Role</dt>
                <dd className="font-medium capitalize text-ink">
                  {profile?.role ?? "karyawan"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="border-t border-border pt-4">
            <ConfirmActionButton
              action={logoutAction}
              title="Keluar dari Akun?"
              description="Kamu akan keluar dari sesi saat ini dan perlu login ulang untuk melihat jadwal serta barang."
              confirmLabel="Ya, Keluar"
              tone="danger"
              triggerClassName="min-h-11 w-full cursor-pointer rounded-xl border border-danger-ink/25 bg-surface px-4 text-sm font-semibold text-danger-ink transition-colors duration-150 hover:bg-danger-bg/60"
            >
              Keluar dari Akun
            </ConfirmActionButton>
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
          <div>
            <h2 className="text-base font-bold text-ink">Perbarui Profil</h2>
            <p className="text-xs text-ink-muted">
              Ubah nama lengkap atau nomor WhatsApp aktif Anda.
            </p>
          </div>

          <AdminProfileForm
            defaultName={profile?.full_name ?? ""}
            defaultWhatsapp={profile?.whatsapp_number ?? ""}
            email={user?.email ?? ""}
          />
        </section>
      </div>
    </div>
  );
}
