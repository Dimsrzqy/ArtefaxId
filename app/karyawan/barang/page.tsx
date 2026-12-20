import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentSession } from "@/lib/supabase/auth";
import { returnLoanAction } from "@/app/actions/loans";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { AdminPageHero } from "@/components/admin/page-hero";
import { KaryawanBorrowModal } from "@/components/karyawan/loan-forms";

interface LoanRow {
  id: string;
  item_id: string;
  event_id: string | null;
  qty: number;
  borrowed_at: string;
  planned_return_at: string | null;
  items: {
    code: string;
    name: string;
    category: string;
  } | null;
  events: {
    title: string;
  } | null;
}

interface ItemRow {
  id: string;
  code: string;
  name: string;
  total_qty: number;
}

interface AssignedEventRow {
  duty: string | null;
  events: { id: string; title: string } | null;
}

export default async function KaryawanBarangPage() {
  const { user } = await getCurrentSession();
  const supabase = await createClient();

  if (!supabase || !user) {
    return (
      <StatePanel
        variant="error"
        title="Sesi tidak tersedia"
        description="Silakan masuk kembali untuk melihat daftar barang yang sedang kamu bawa."
      />
    );
  }

  const reader = createAdminClient() ?? supabase;

  const [loansRes, itemsRes, assignmentsRes, activeLoansAllRes] =
    await Promise.all([
      supabase
        .from("loans")
        .select(
          "id, item_id, event_id, qty, borrowed_at, planned_return_at, items (code, name, category), events (title)"
        )
        .eq("employee_id", user.id)
        .is("returned_at", null)
        .order("borrowed_at", { ascending: false })
        .returns<LoanRow[]>(),
      supabase
        .from("items")
        .select("id, code, name, total_qty")
        .eq("condition", "baik")
        .order("name", { ascending: true })
        .returns<ItemRow[]>(),
      supabase
        .from("event_assignments")
        .select("duty, events (id, title)")
        .eq("employee_id", user.id)
        .returns<AssignedEventRow[]>(),
      reader
        .from("loans")
        .select("item_id, qty")
        .is("returned_at", null)
        .returns<{ item_id: string; qty: number }[]>(),
    ]);

  if (loansRes.error) {
    return (
      <StatePanel
        variant="error"
        title="Gagal memuat daftar barang"
        description={loansRes.error.message}
      />
    );
  }

  const loans = loansRes.data ?? [];
  const totalBorrowedUnits = loans.reduce((sum, l) => sum + l.qty, 0);

  const outByItem = new Map<string, number>();
  for (const l of activeLoansAllRes.data ?? []) {
    outByItem.set(l.item_id, (outByItem.get(l.item_id) ?? 0) + l.qty);
  }

  const availableItems = (itemsRes.data ?? []).map((item) => ({
    id: item.id,
    code: item.code,
    name: item.name,
    available: Math.max(item.total_qty - (outByItem.get(item.id) ?? 0), 0),
  }));

  const myEvents = (assignmentsRes.data ?? [])
    .filter((a) => a.duty && a.duty.toUpperCase().includes("PIC"))
    .map((a) => a.events)
    .filter((e): e is { id: string; title: string } => Boolean(e));

  return (
    <div className="space-y-6">
      <AdminPageHero
        section="Operasional"
        title="Barang Saya"
        description="Catat barang inventori yang sedang kamu bawa dan tandai kembali beserta kondisinya setelah event selesai."
        icon={
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
            <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
          </svg>
        }
        rightSlot={
          <KaryawanBorrowModal
            items={availableItems}
            events={myEvents}
            inline
          />
        }
        stats={[
          {
            label: "Jenis Barang Dibawa",
            value: loans.length,
            hint: "Item aktif belum kembali",
            tone: "brand",
          },
          {
            label: "Total Unit Dibawa",
            value: totalBorrowedUnits,
            hint: "Akumulasi jumlah barang",
            tone: totalBorrowedUnits > 0 ? "warning" : "success",
          },
          {
            label: "Event PIC",
            value: myEvents.length,
            hint: "Event tempat kamu jadi PIC",
            tone: "success",
          },
        ]}
      />

      {loans.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
          <StatePanel
            variant="empty"
            title="Belum ada barang yang sedang kamu bawa"
            description="Tekan Catat Barang Dibawa di kanan atas untuk mencatat barang inventori yang kamu ambil."
          />
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {loans.map((loan) => (
            <li
              key={loan.id}
              className="flex flex-col justify-between space-y-3.5 rounded-2xl border border-border bg-surface p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)]"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-bold text-ink">
                      {loan.items?.name ?? "Barang Inventori"}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Kode: {loan.items?.code ?? "-"}
                      {loan.events?.title ? ` • Event: ${loan.events.title}` : ""}
                    </p>
                  </div>
                  <StatusBadge tone="warning">Dibawa ({loan.qty})</StatusBadge>
                </div>

                <p className="text-xs tabular-nums text-ink-muted">
                  Dibawa sejak{" "}
                  {new Date(loan.borrowed_at).toLocaleString("id-ID", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Jakarta",
                  })}{" "}
                  WIB
                </p>
              </div>

              <form
                action={returnLoanAction}
                suppressHydrationWarning
                className="flex flex-wrap items-center gap-2 border-t border-border pt-3.5"
              >
                <input
                  type="hidden"
                  name="loan_id"
                  value={loan.id}
                  suppressHydrationWarning
                />
                <input
                  type="hidden"
                  name="item_id"
                  value={loan.item_id}
                  suppressHydrationWarning
                />
                {loan.event_id && (
                  <input
                    type="hidden"
                    name="event_id"
                    value={loan.event_id}
                    suppressHydrationWarning
                  />
                )}
                <select
                  name="return_condition"
                  defaultValue="baik"
                  aria-label="Kondisi saat kembali"
                  suppressHydrationWarning
                  className="min-h-11 cursor-pointer rounded-xl border border-border bg-bg px-3 text-xs font-medium text-ink focus:border-brand focus:bg-surface"
                >
                  <option value="baik">Kondisi Baik</option>
                  <option value="rusak">Kondisi Rusak</option>
                </select>
                <input
                  name="return_notes"
                  type="text"
                  placeholder="Catatan kembali (opsional)"
                  suppressHydrationWarning
                  className="min-h-11 flex-1 rounded-xl border border-border bg-bg px-3 text-xs text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
                />
                <button
                  type="submit"
                  suppressHydrationWarning
                  className="min-h-11 cursor-pointer rounded-xl bg-brand px-4 text-xs font-semibold text-brand-ink transition-colors hover:bg-brand-hover"
                >
                  Kembalikan
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
