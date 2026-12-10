import { getCurrentSession } from "@/lib/supabase/auth";
import { logoutAction } from "@/app/actions/auth";
import { StatusBadge } from "@/components/ui/status-badge";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";

export default async function KaryawanProfilPage() {
  const { user, profile } = await getCurrentSession();

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-ink">
          Profil Karyawan
        </h1>
        <p className="text-sm text-ink-muted">
          Informasi akun dan nomor WhatsApp yang terdaftar untuk notifikasi
          penugasan.
        </p>
      </header>

      <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-ink">
            {profile?.full_name ?? "Karyawan"}
          </h2>
          <StatusBadge tone="success">Aktif</StatusBadge>
        </div>

        <dl className="divide-y divide-border text-sm">
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-ink-muted">Email</dt>
            <dd className="font-medium text-ink">{user?.email ?? "-"}</dd>
          </div>
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-ink-muted">Nomor WhatsApp</dt>
            <dd className="font-medium tabular-nums text-ink">
              {profile?.whatsapp_number ?? "-"}
            </dd>
          </div>
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-ink-muted">Role</dt>
            <dd className="font-medium capitalize text-ink">
              {profile?.role ?? "karyawan"}
            </dd>
          </div>
        </dl>

        <div className="pt-2">
          <ConfirmActionButton
            action={logoutAction}
            title="Keluar dari Akun?"
            description="Kamu akan keluar dari sesi saat ini dan perlu login ulang untuk melihat jadwal serta barang."
            confirmLabel="Ya, Keluar"
            tone="danger"
            triggerClassName="min-h-11 w-full cursor-pointer rounded-lg border border-danger-ink/25 bg-surface px-4 text-sm font-semibold text-danger-ink transition-colors duration-150 hover:bg-danger-bg/60"
          >
            Keluar dari Akun
          </ConfirmActionButton>
        </div>
      </section>
    </div>
  );
}
