import { createClient } from "@/lib/supabase/server";
import { getCurrentSession } from "@/lib/supabase/auth";
import { returnLoanAction } from "@/app/actions/loans";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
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

  const [loansRes, itemsRes, assignmentsRes] = await Promise.all([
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
  const availableItems = (itemsRes.data ?? []).map((item) => ({
    id: item.id,
    code: item.code,
    name: item.name,
    available: item.total_qty,
  }));
  const myEvents = (assignmentsRes.data ?? [])
    .filter((a) => a.duty && a.duty.toUpperCase().includes("PIC"))
    .map((a) => a.events)
    .filter((e): e is { id: string; title: string } => Boolean(e));

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-xl font-bold tracking-tight text-ink">
          Barang Saya
        </h1>
        <p className="text-sm text-ink-muted">
          Catat barang yang kamu bawa dan tandai kembali setelah event selesai.
        </p>
      </header>

      <KaryawanBorrowModal items={availableItems} events={myEvents} />

      {loans.length === 0 ? (
        <StatePanel
          variant="empty"
          title="Belum ada barang yang sedang kamu bawa"
          description="Tekan Catat Barang Dibawa di atas untuk mencatat barang inventori yang kamu ambil."
        />
      ) : (
        <ul className="space-y-3">
          {loans.map((loan) => (
            <li
              key={loan.id}
              className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-base font-semibold text-ink">
                    {loan.items?.name ?? "Barang Inventori"}
                  </p>
                  <p className="text-xs text-ink-muted">
                    Kode: {loan.items?.code ?? "-"}
                    {loan.events?.title ? ` • ${loan.events.title}` : ""}
                  </p>
                </div>
                <StatusBadge tone="warning">
                  Dibawa ({loan.qty})
                </StatusBadge>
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

              <form
                action={returnLoanAction}
                className="flex flex-wrap items-center gap-2 border-t border-border pt-3"
              >
                <input type="hidden" name="loan_id" value={loan.id} />
                <input type="hidden" name="item_id" value={loan.item_id} />
                {loan.event_id && (
                  <input type="hidden" name="event_id" value={loan.event_id} />
                )}
                <select
                  name="return_condition"
                  defaultValue="baik"
                  aria-label="Kondisi saat kembali"
                  className="min-h-11 rounded-xl border border-border bg-bg px-3 text-xs font-medium text-ink"
                >
                  <option value="baik">Kondisi Baik</option>
                  <option value="rusak">Kondisi Rusak</option>
                </select>
                <input
                  name="return_notes"
                  type="text"
                  placeholder="Catatan kembali (opsional)"
                  className="min-h-11 flex-1 rounded-xl border border-border bg-bg px-3 text-xs text-ink placeholder:text-ink-muted/70"
                />
                <button
                  type="submit"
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
