import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminShell } from "@/components/layout/admin-shell";

async function AdminGuard({ children }: { children: ReactNode }) {
  const { isConfigured, user, profile } = await getCurrentSession();

  if (!isConfigured || !user) {
    redirect("/");
  }

  if (!profile || profile.status !== "aktif") {
    redirect("/menunggu");
  }

  if (profile.role !== "admin") {
    redirect("/karyawan/job");
  }

  const supabase = createAdminClient() ?? (await createClient());
  let pendingCount = 0;
  if (supabase) {
    const { count } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "karyawan")
      .eq("status", "menunggu");
    pendingCount = count ?? 0;
  }

  return (
    <AdminShell
      userName={profile.full_name}
      userEmail={user.email ?? ""}
      userWhatsapp={profile.whatsapp_number}
      pendingEmployeesCount={pendingCount}
    >
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-bg px-4 text-sm text-ink-muted">
          Memuat panel admin...
        </div>
      }
    >
      <AdminGuard>{children}</AdminGuard>
    </Suspense>
  );
}
