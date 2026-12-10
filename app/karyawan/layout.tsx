import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/supabase/auth";
import { KaryawanShell } from "@/components/layout/karyawan-shell";

async function KaryawanGuard({ children }: { children: ReactNode }) {
  const { isConfigured, user, profile } = await getCurrentSession();

  if (!isConfigured || !user) {
    redirect("/");
  }

  if (!profile || profile.status !== "aktif") {
    redirect("/menunggu");
  }

  if (profile.role === "admin") {
    redirect("/admin");
  }

  return <KaryawanShell userName={profile.full_name}>{children}</KaryawanShell>;
}

export default function KaryawanLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-bg px-4 text-sm text-ink-muted">
          Memuat halaman karyawan...
        </div>
      }
    >
      <KaryawanGuard>{children}</KaryawanGuard>
    </Suspense>
  );
}
