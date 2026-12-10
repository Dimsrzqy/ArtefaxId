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
        <header className="flex flex-col items-center space-y-2 text-center">
          <div className="flex items-center justify-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0088BD] to-[#0E5176] text-base font-bold text-white shadow-xs"
            >
              A
            </span>
            <span className="text-lg font-bold tracking-tight text-ink">
              Web Artefax
            </span>
          </div>
          <h1 className="pt-1 text-2xl font-bold tracking-tight text-ink">
            Masuk ke Akun
          </h1>
          <p className="max-w-sm text-sm text-ink-muted">
            Kelola penugasan event, inventori barang, dan operasional tim.
          </p>
        </header>

        <section className="relative overflow-hidden rounded-2xl border border-border bg-surface p-6 shadow-[0_10px_35px_rgba(15,23,42,0.06)] sm:p-8">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0088BD] to-[#0E5176]"
          />
          <Suspense
            fallback={
              <p className="text-center text-sm text-ink-muted">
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
