import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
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

  const supabase = await createClient();
  let activeLoansCount = 0;
  if (supabase) {
    const { count } = await supabase
      .from("loans")
      .select("id", { count: "exact", head: true })
      .eq("employee_id", user.id)
      .is("returned_at", null);
    activeLoansCount = count ?? 0;
  }

  return (
    <KaryawanShell
      userName={profile.full_name}
      userEmail={user.email ?? ""}
      userWhatsapp={profile.whatsapp_number}
      activeLoansCount={activeLoansCount}
    >
      {children}
    </KaryawanShell>
  );
}

export default function KaryawanLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-bg px-4 text-sm text-ink-muted">
          Memuat panel karyawan...
        </div>
      }
    >
      <KaryawanGuard>{children}</KaryawanGuard>
    </Suspense>
  );
}
