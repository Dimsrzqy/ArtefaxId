import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/supabase/auth";
import { LoginForm } from "@/components/auth/login-form";

async function LoginGate() {
  const { isConfigured, user, profile } = await getCurrentSession();

  if (user) {
    if (!profile || profile.status !== "aktif") {
      redirect("/menunggu");
    }
    if (profile.role === "admin") {
      redirect("/admin");
    }
    redirect("/karyawan/job");
  }

  return <LoginForm supabaseReady={isConfigured} />;
}

export default function LoginPage() {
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
            Masuk ke Akun
          </h1>
          <p className="text-sm text-ink-muted">
            Kelola penugasan event, inventori barang, dan operasional tim.
          </p>
        </header>

        <section className="rounded-2xl border border-border bg-surface p-6 shadow-[0_8px_30px_rgba(15,23,42,0.05)] sm:p-8">
          <Suspense
            fallback={
              <p className="text-sm text-ink-muted">
                Memeriksa status sesi...
              </p>
            }
          >
            <LoginGate />
          </Suspense>
        </section>
      </div>
    </main>
  );
}
