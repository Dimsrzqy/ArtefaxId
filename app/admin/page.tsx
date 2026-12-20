import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentSession } from "@/lib/supabase/auth";
import { updateEmployeeStatusAction } from "@/app/actions/karyawan";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  FinanceChart,
  type FinanceChartTransaction,
} from "@/components/admin/finance-chart";
import { syncExpiredEventsStatus } from "@/lib/supabase/events-sync";

interface PendingEmployee {
  id: string;
  full_name: string;
  whatsapp_number: string;
  created_at: string;
}

interface UpcomingEvent {
  id: string;
  title: string;
  location_name: string;
  starts_at: string;
  status: "terjadwal" | "berlangsung" | "selesai" | "dibatalkan";
}

interface DamagedItem {
  id: string;
  code: string;
  name: string;
  category: string;
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default async function AdminDashboardPage() {
  const { profile } = await getCurrentSession();
  const supabase = createAdminClient() ?? (await createClient());

  if (!supabase) {
    return (
      <StatePanel
        variant="error"
        title="Supabase belum terhubung"
        description="Lengkapi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local."
      />
    );
  }

  await syncExpiredEventsStatus(supabase);

  const [
    pendingRes,
    totalEmployeesRes,
    activeEmployeesRes,
    totalEventsRes,
    upcomingEventsRes,
    activeLoansRes,
    damagedItemsRes,
    transactionsRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, whatsapp_number, created_at", { count: "exact" })
      .eq("role", "karyawan")
      .eq("status", "menunggu")
      .order("created_at", { ascending: false })
      .limit(5)
      .returns<PendingEmployee[]>(),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "karyawan"),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "karyawan")
      .eq("status", "aktif"),
    supabase.from("events").select("id", { count: "exact", head: true }),
    supabase
      .from("events")
      .select("id, title, location_name, starts_at, status", { count: "exact" })
      .in("status", ["terjadwal", "berlangsung"])
      .order("starts_at", { ascending: true })
      .limit(5)
      .returns<UpcomingEvent[]>(),
    supabase
      .from("loans")
      .select("id", { count: "exact", head: true })
      .is("returned_at", null),
    supabase
      .from("items")
      .select("id, code, name, category", { count: "exact" })
      .eq("condition", "rusak")
      .limit(5)
      .returns<DamagedItem[]>(),
    supabase
      .from("event_transactions")
      .select("type, amount, transaction_date")
      .order("transaction_date", { ascending: true })
      .limit(200)
      .returns<FinanceChartTransaction[]>(),
  ]);

  const pendingEmployees = pendingRes.data ?? [];
  const pendingCount = pendingRes.count ?? pendingEmployees.length;
  const totalEmployeesCount = totalEmployeesRes.count ?? 0;
  const activeEmployeesCount = activeEmployeesRes.count ?? 0;
  const totalEventsCount = totalEventsRes.count ?? 0;
  const upcomingEvents = upcomingEventsRes.data ?? [];
  const upcomingEventsCount = upcomingEventsRes.count ?? upcomingEvents.length;
  const activeLoansCount = activeLoansRes.count ?? 0;
  const damagedItems = damagedItemsRes.data ?? [];
  const damagedCount = damagedItemsRes.count ?? damagedItems.length;
  const transactions = transactionsRes.data ?? [];
  const totalMasuk = transactions
    .filter((t) => t.type === "masuk")
    .reduce((sum, t) => sum + Number(t.amount ?? 0), 0);
  const totalKeluar = transactions
    .filter((t) => t.type === "keluar")
    .reduce((sum, t) => sum + Number(t.amount ?? 0), 0);
  const keuntungan = totalMasuk - totalKeluar;

  const nowWib = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  return (
    <div className="space-y-6">
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0077A8] via-[#0088BD] to-[#0E5176] px-6 py-7 text-white shadow-[0_8px_24px_rgba(14,81,118,0.18)]">
        <div className="relative z-10 space-y-2">
          <p className="text-xs font-medium tabular-nums text-white/90">
            {nowWib} WIB
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Selamat datang, {profile?.full_name ?? "Admin"}
          </h1>
          <p className="text-sm text-white/90">
            Panel Admin Operasional &mdash; Web Artefax (Event, Inventori &amp;
            Keuangan)
          </p>
        </div>
      </header>

      <section
        aria-label="Ringkasan status operasional"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <article className="group flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-150 hover:border-accent/40 hover:shadow-[0_6px_20px_rgba(15,23,42,0.07)]">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Total Event
              </p>
              <p className="text-3xl font-bold tracking-tight tabular-nums text-ink">
                {totalEventsCount}
              </p>
              <p className="text-xs tabular-nums text-ink-muted">
                {upcomingEventsCount} terjadwal &amp; aktif
              </p>
            </div>
            <span
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-accent/25 bg-accent/12 text-brand"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect width="18" height="18" x="3" y="4" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
            <span className="font-medium text-ink-muted">Semua jadwal</span>
            <Link
              href="/admin/event"
              className="font-semibold text-brand transition-colors hover:text-brand-hover"
            >
              Lihat Event &rarr;
            </Link>
          </div>
        </article>

        <article className="group flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-150 hover:border-brand/30 hover:shadow-[0_6px_20px_rgba(15,23,42,0.07)]">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Karyawan
              </p>
              <p className="text-3xl font-bold tracking-tight tabular-nums text-ink">
                {totalEmployeesCount}
              </p>
              <p className="text-xs tabular-nums text-ink-muted">
                {activeEmployeesCount} aktif &bull; {pendingCount} menunggu
              </p>
            </div>
            <span
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-warning-ink/20 bg-warning-bg text-warning-ink"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
            <span className="font-medium text-ink-muted">Tim terdaftar</span>
            <Link
              href="/admin/karyawan"
              className="font-semibold text-brand transition-colors hover:text-brand-hover"
            >
              Kelola &rarr;
            </Link>
          </div>
        </article>

        <article className="group flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-150 hover:border-brand/30 hover:shadow-[0_6px_20px_rgba(15,23,42,0.07)]">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Barang Dibawa &amp; Rusak
              </p>
              <p className="text-3xl font-bold tracking-tight tabular-nums text-ink">
                {activeLoansCount + damagedCount}
              </p>
              <p className="text-xs tabular-nums text-ink-muted">
                {activeLoansCount} dibawa &bull; {damagedCount} rusak
              </p>
            </div>
            <span
              aria-hidden="true"
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                damagedCount > 0
                  ? "border-danger-ink/20 bg-danger-bg text-danger-ink"
                  : "border-success-ink/20 bg-success-bg text-success-ink"
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
              </svg>
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
            <StatusBadge tone={damagedCount > 0 ? "danger" : "success"}>
              {damagedCount > 0 ? "Perlu Cek" : "Kondisi Aman"}
            </StatusBadge>
            <Link
              href="/admin/inventori"
              className="font-semibold text-brand transition-colors hover:text-brand-hover"
            >
              Inventori &rarr;
            </Link>
          </div>
        </article>

        <article className="group flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-150 hover:border-brand/30 hover:shadow-[0_6px_20px_rgba(15,23,42,0.07)]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Keuntungan
              </p>
              <p
                className={`truncate text-2xl font-bold tracking-tight tabular-nums sm:text-[26px] ${
                  keuntungan > 0
                    ? "text-success-ink"
                    : keuntungan < 0
                      ? "text-danger-ink"
                      : "text-ink"
                }`}
              >
                {formatRupiah(keuntungan)}
              </p>
              <p className="text-xs text-ink-muted">
                Laba bersih seluruh event
              </p>
            </div>
            <span
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-brand/20 bg-brand/10 text-brand"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
                <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
              </svg>
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
            <span className="font-medium text-ink-muted">Arus kas bersih</span>
            <Link
              href="/admin/keuangan"
              className="font-semibold text-brand transition-colors hover:text-brand-hover"
            >
              Keuangan &rarr;
            </Link>
          </div>
        </article>
      </section>

      <FinanceChart transactions={transactions} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.55fr_1fr]">
        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-muted/40 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Event Terdekat (WIB)
              </h2>
              <p className="text-xs text-ink-muted">
                Jadwal produksi dan penugasan tim yang akan datang.
              </p>
            </div>
            <Link
              href="/admin/event"
              className="text-xs font-semibold text-brand transition-colors hover:text-brand-hover"
            >
              Semua Event
            </Link>
          </div>

          {upcomingEvents.length === 0 ? (
            <div className="p-5">
              <StatePanel
                variant="empty"
                title="Belum ada event terjadwal"
                description="Event yang dijadwalkan akan tampil di sini secara otomatis."
              />
            </div>
          ) : (
            <>
              <div className="hidden grid-cols-[1.3fr_1.1fr_1fr_96px] gap-4 border-b border-border bg-surface-muted/70 px-5 py-3 text-xs font-medium text-ink-muted md:grid">
                <span>Nama Event</span>
                <span>Tanggal &amp; Jam WIB</span>
                <span>Lokasi</span>
                <span>Status</span>
              </div>

              <ul className="divide-y divide-border">
                {upcomingEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="grid grid-cols-1 gap-2 px-5 py-4 transition-colors duration-150 hover:bg-surface-muted/40 md:grid-cols-[1.3fr_1.1fr_1fr_96px] md:items-center md:gap-4"
                  >
                    <p className="text-sm font-semibold text-ink">{ev.title}</p>
                    <p className="text-xs tabular-nums text-ink-muted">
                      {new Date(ev.starts_at).toLocaleString("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Jakarta",
                      })}{" "}
                      WIB
                    </p>
                    <p className="text-xs text-ink-muted">{ev.location_name}</p>
                    <div>
                      <StatusBadge
                        tone={ev.status === "berlangsung" ? "success" : "warning"}
                      >
                        {ev.status === "berlangsung" ? "Berlangsung" : "Terjadwal"}
                      </StatusBadge>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
            <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-muted/40 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Pendaftar Karyawan Menunggu
                </h2>
                <p className="text-xs text-ink-muted">
                  Verifikasi akun staf lapangan baru
                </p>
              </div>
              <StatusBadge tone={pendingCount > 0 ? "warning" : "neutral"}>
                {pendingCount} Menunggu
              </StatusBadge>
            </div>

            {pendingEmployees.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-ink-muted">
                Tidak ada pendaftar karyawan yang menunggu persetujuan.
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {pendingEmployees.map((emp) => (
                  <li
                    key={emp.id}
                    className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors duration-150 hover:bg-surface-muted/40 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {emp.full_name}
                      </p>
                      <p className="text-xs tabular-nums text-ink-muted">
                        WA: {emp.whatsapp_number}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <form
                        action={updateEmployeeStatusAction}
                        suppressHydrationWarning
                      >
                        <input
                          type="hidden"
                          name="employee_id"
                          value={emp.id}
                          suppressHydrationWarning
                        />
                        <input
                          type="hidden"
                          name="status"
                          value="nonaktif"
                          suppressHydrationWarning
                        />
                        <button
                          type="submit"
                          suppressHydrationWarning
                          className="min-h-9 cursor-pointer rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink transition-colors duration-150 hover:bg-surface-muted"
                        >
                          Tolak
                        </button>
                      </form>
                      <form
                        action={updateEmployeeStatusAction}
                        suppressHydrationWarning
                      >
                        <input
                          type="hidden"
                          name="employee_id"
                          value={emp.id}
                          suppressHydrationWarning
                        />
                        <input
                          type="hidden"
                          name="status"
                          value="aktif"
                          suppressHydrationWarning
                        />
                        <button
                          type="submit"
                          suppressHydrationWarning
                          className="min-h-9 cursor-pointer rounded-lg bg-accent px-3 text-xs font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
                        >
                          Setujui
                        </button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
            <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-muted/40 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Barang Rusak
                </h2>
                <p className="text-xs text-ink-muted">
                  Inventori yang memerlukan tindak lanjut
                </p>
              </div>
              <StatusBadge tone={damagedCount > 0 ? "danger" : "success"}>
                {damagedCount} Item
              </StatusBadge>
            </div>

            {damagedItems.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-ink-muted">
                Semua barang inventori dalam kondisi baik.
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {damagedItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors duration-150 hover:bg-surface-muted/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {item.name}
                      </p>
                      <p className="text-xs text-ink-muted">
                        Kode: {item.code} &bull; {item.category}
                      </p>
                    </div>
                    <StatusBadge tone="danger">Rusak</StatusBadge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
