import { Suspense } from "react";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { RegisterForm } from "@/components/auth/register-form";

function RegisterGate() {
  const { isConfigured } = getSupabaseConfig();
  return <RegisterForm supabaseReady={isConfigured} />;
}

export default function DaftarPage() {
  return (
    <main className="flex min-h-dvh flex-1 flex-col items-center justify-center bg-bg px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        <header className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-sm font-bold text-accent-ink"
            >
              A
            </span>
            <span className="text-base font-semibold tracking-tight text-ink">
              Web Artefax
            </span>
          </div>
          <h1 className="pt-2 text-2xl font-semibold tracking-tight text-ink">
            Daftar Akun Karyawan
          </h1>
          <p className="text-sm text-ink-muted">
            Setelah mendaftar, akun akan berstatus menunggu hingga disetujui
            oleh admin.
          </p>
        </header>

        <section className="rounded-2xl border border-border bg-surface p-6 shadow-[0_8px_30px_rgba(15,23,42,0.05)] sm:p-8">
          <Suspense
            fallback={
              <p className="text-sm text-ink-muted">Memuat formulir...</p>
            }
          >
            <RegisterGate />
          </Suspense>
        </section>
      </div>
    </main>
  );
}
