import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/supabase/auth";
import { logoutAction } from "@/app/actions/auth";
import { StatusBadge } from "@/components/ui/status-badge";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";

async function PendingStatusCard() {
  const { isConfigured, user, profile } = await getCurrentSession();

  if (!isConfigured || !user) {
    redirect("/");
  }

  if (profile?.status === "aktif") {
    redirect(profile.role === "admin" ? "/admin" : "/karyawan/job");
  }

  const isDisabled = profile?.status === "nonaktif";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-ink">
          {profile?.full_name ?? user.email}
        </span>
        <StatusBadge tone={isDisabled ? "danger" : "warning"}>
          {isDisabled ? "Nonaktif" : "Menunggu Persetujuan"}
        </StatusBadge>
      </div>

      <p className="text-sm leading-6 text-ink-muted">
        {isDisabled
          ? "Akun kamu saat ini dinonaktifkan oleh admin. Hubungi admin Artefax jika kamu masih memerlukan akses."
          : "Pendaftaran akun karyawan kamu sudah tercatat. Admin perlu menyetujui akun ini terlebih dahulu sebelum kamu dapat melihat jadwal event dan mencatat barang."}
      </p>

      <div className="pt-2">
        <ConfirmActionButton
          action={logoutAction}
          title="Keluar dari Akun?"
          description="Kamu akan keluar dari sesi saat ini."
          confirmLabel="Ya, Keluar"
          tone="danger"
          triggerClassName="min-h-11 w-full cursor-pointer rounded-lg border border-danger-ink/25 bg-surface px-4 text-sm font-medium text-danger-ink transition-colors duration-150 hover:bg-danger-bg/60"
        >
          Keluar dari Akun
        </ConfirmActionButton>
      </div>
    </div>
  );
}

export default function MenungguPage() {
  return (
    <main className="flex min-h-dvh flex-1 flex-col items-center justify-center bg-bg px-4 py-8">
      <div className="w-full max-w-md space-y-5">
        <header className="space-y-1">
          <p className="text-sm font-semibold text-brand">Web Artefax</p>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Status Akun
          </h1>
        </header>

        <section className="rounded-xl border border-border bg-surface p-6">
          <Suspense
            fallback={
              <p className="text-sm text-ink-muted">
                Memuat status akun...
              </p>
            }
          >
            <PendingStatusCard />
          </Suspense>
        </section>
      </div>
    </main>
  );
}
