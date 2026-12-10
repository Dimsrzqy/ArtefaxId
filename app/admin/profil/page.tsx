import { getCurrentSession } from "@/lib/supabase/auth";
import { AdminProfileForm } from "@/components/admin/profile-form";

export default async function AdminProfilPage() {
  const { user, profile } = await getCurrentSession();

  return (
    <div className="max-w-xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Edit Profil Admin
        </h1>
        <p className="text-sm text-ink-muted">
          Perbarui nama tampilan dan nomor WhatsApp akun Anda.
        </p>
      </header>

      <section className="rounded-2xl border border-border bg-surface p-6 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
        <AdminProfileForm
          defaultName={profile?.full_name ?? ""}
          defaultWhatsapp={profile?.whatsapp_number ?? "62"}
          email={user?.email ?? ""}
        />
      </section>
    </div>
  );
}
