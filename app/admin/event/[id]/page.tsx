import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  removeEventAssignmentAction,
  removeEventExternalItemAction,
  updateEventStatusAction,
} from "@/app/actions/events";
import { returnLoanAction } from "@/app/actions/loans";
import { StatusBadge } from "@/components/ui/status-badge";
import { StatePanel } from "@/components/ui/state-panel";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import {
  AddAssignmentForm,
  AddEventLoanForm,
  AddEventTransactionForm,
} from "@/components/admin/event-detail-forms";
import {
  findConflictingEvent,
  formatWibClockRange,
  formatWibTimeRange,
  getEffectiveEventStatus,
  isEventFinished,
  isSameWibDate,
  type ScheduledEventWindow,
} from "@/lib/schedule";
import { syncExpiredEventsStatus } from "@/lib/supabase/events-sync";
import { splitEventNotesAndExternalItems } from "@/lib/external-items";
import { fetchExternalItemsByEventIds } from "@/lib/supabase/external-items-db";

interface EventDetail {
  id: string;
  title: string;
  location_name: string;
  shareloc_url: string | null;
  starts_at: string;
  ends_at: string;
  notes: string | null;
  status: "terjadwal" | "berlangsung" | "selesai" | "dibatalkan";
  clients: { name: string } | null;
}

interface AssignmentRow {
  id: string;
  employee_id: string;
  duty: string | null;
}

interface LoanRow {
  id: string;
  item_id: string;
  employee_id: string;
  qty: number;
  borrowed_at: string;
  returned_at: string | null;
  return_condition: "baik" | "rusak" | null;
  items: { code: string; name: string } | null;
}

interface TransactionRow {
  id: string;
  type: "masuk" | "keluar";
  category: string;
  description: string;
  amount: number;
  transaction_date: string;
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default async function AdminEventDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const resolvedSearch = searchParams ? await searchParams : {};
  const activeTab =
    resolvedSearch.tab === "barang" || resolvedSearch.tab === "keuangan"
      ? resolvedSearch.tab
      : "jadwal";

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) {
    return (
      <StatePanel
        variant="error"
        title="Supabase belum terhubung"
        description="Lengkapi konfigurasi Supabase di .env.local."
      />
    );
  }

  await syncExpiredEventsStatus(supabase);

  const [
    eventRes,
    assignmentsRes,
    allAssignmentsRes,
    loansRes,
    transactionsRes,
    employeesRes,
    itemsRes,
    activeLoansAllRes,
  ] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, title, location_name, shareloc_url, starts_at, ends_at, notes, status, clients (name)"
      )
      .eq("id", id)
      .single<EventDetail>(),
    supabase
      .from("event_assignments")
      .select("id, employee_id, duty")
      .eq("event_id", id)
      .returns<AssignmentRow[]>(),
    supabase
      .from("event_assignments")
      .select(
        "employee_id, event_id, events (id, title, location_name, starts_at, ends_at, status)"
      )
      .returns<
        {
          employee_id: string;
          event_id: string;
          events: ScheduledEventWindow | null;
        }[]
      >(),
    supabase
      .from("loans")
      .select(
        "id, item_id, employee_id, qty, borrowed_at, returned_at, return_condition, items (code, name)"
      )
      .eq("event_id", id)
      .order("borrowed_at", { ascending: false })
      .returns<LoanRow[]>(),
    supabase
      .from("event_transactions")
      .select("id, type, category, description, amount, transaction_date")
      .eq("event_id", id)
      .order("transaction_date", { ascending: false })
      .returns<TransactionRow[]>(),
    supabase
      .from("profiles")
      .select("id, full_name, whatsapp_number, role, status")
      .order("full_name", { ascending: true })
      .returns<
        {
          id: string;
          full_name: string;
          whatsapp_number: string;
          role: string;
          status: string;
        }[]
      >(),
    supabase
      .from("items")
      .select("id, code, name, total_qty, condition")
      .order("name", { ascending: true })
      .returns<
        {
          id: string;
          code: string;
          name: string;
          total_qty: number;
          condition: "baik" | "rusak";
        }[]
      >(),
    supabase
      .from("loans")
      .select("item_id, qty")
      .is("returned_at", null)
      .returns<{ item_id: string; qty: number }[]>(),
  ]);

  if (eventRes.error || !eventRes.data) {
    notFound();
  }

  const externalItemsMap = await fetchExternalItemsByEventIds(supabase, [
    { id: eventRes.data.id, notes: eventRes.data.notes },
  ]);
  const externalItems = externalItemsMap.get(eventRes.data.id) ?? [];

  const ev = {
    ...eventRes.data,
    notes: splitEventNotesAndExternalItems(eventRes.data.notes).cleanNotes,
    status: getEffectiveEventStatus(eventRes.data),
  };
  const assignments = assignmentsRes.data ?? [];
  const loans = loansRes.data ?? [];
  const transactions = transactionsRes.data ?? [];
  const allProfiles = employeesRes.data ?? [];
  const activeEmployees = allProfiles.filter(
    (p) => p.role === "karyawan" && p.status === "aktif"
  );
  const profileMap = new Map(allProfiles.map((p) => [p.id, p]));

  const assignedSet = new Set(assignments.map((a) => a.employee_id));
  const otherEventsByEmp = new Map<string, ScheduledEventWindow[]>();
  for (const row of allAssignmentsRes.data ?? []) {
    if (!row.events || row.event_id === ev.id) continue;
    const list = otherEventsByEmp.get(row.employee_id) ?? [];
    list.push(row.events);
    otherEventsByEmp.set(row.employee_id, list);
  }

  const employeeAvailability = activeEmployees.map((emp) => {
    const alreadyAssigned = assignedSet.has(emp.id);
    const otherEvents = otherEventsByEmp.get(emp.id) ?? [];
    const conflict = findConflictingEvent(ev, otherEvents);
    const sameDayOther = !conflict
      ? otherEvents.find(
          (other) =>
            other.status !== "dibatalkan" &&
            !isEventFinished(other) &&
            isSameWibDate(ev.starts_at, other.starts_at)
        )
      : undefined;

    return {
      id: emp.id,
      full_name: emp.full_name,
      alreadyAssigned,
      conflictLabel: conflict
        ? `Bentrok: ${conflict.title} (${formatWibClockRange(conflict.starts_at, conflict.ends_at)})`
        : null,
      sameDayNote: sameDayOther
        ? `Ada jadwal lain ${formatWibClockRange(sameDayOther.starts_at, sameDayOther.ends_at)} (beda jam)`
        : null,
    };
  });

  const outByItem = new Map<string, number>();
  for (const l of activeLoansAllRes.data ?? []) {
    outByItem.set(l.item_id, (outByItem.get(l.item_id) ?? 0) + l.qty);
  }
  const availableItems = (itemsRes.data ?? []).map((item) => ({
    id: item.id,
    code: item.code,
    name: item.name,
    available:
      item.condition === "rusak"
        ? 0
        : Math.max(item.total_qty - (outByItem.get(item.id) ?? 0), 0),
  }));

  const totalMasuk = transactions
    .filter((t) => t.type === "masuk")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const totalKeluar = transactions
    .filter((t) => t.type === "keluar")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const labaBersih = totalMasuk - totalKeluar;

  const statusTone =
    ev.status === "selesai" || ev.status === "berlangsung"
      ? "success"
      : ev.status === "dibatalkan"
        ? "danger"
        : "warning";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/admin/event"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:text-brand-hover"
        >
          &larr; Kembali ke Daftar Event
        </Link>
      </div>

      <header className="rounded-2xl border border-border bg-surface p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-ink">
                {ev.title}
              </h1>
              <StatusBadge tone={statusTone}>{ev.status}</StatusBadge>
            </div>
            <p className="text-sm text-ink-muted">
              {ev.location_name}
              {ev.clients?.name ? ` • Klien: ${ev.clients.name}` : ""}
            </p>
            <p className="text-xs tabular-nums text-ink-muted">
              {formatWibTimeRange(ev.starts_at, ev.ends_at)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ev.shareloc_url && (
              <a
                href={ev.shareloc_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted"
              >
                Buka Lokasi
              </a>
            )}

            <form
              action={updateEventStatusAction}
              suppressHydrationWarning
              className="flex items-center gap-1.5"
            >
              <input
                type="hidden"
                name="event_id"
                value={ev.id}
                suppressHydrationWarning
              />
              <select
                name="status"
                defaultValue={ev.status}
                aria-label="Ubah status event"
                suppressHydrationWarning
                className="min-h-10 rounded-xl border border-border bg-bg px-3 text-xs font-medium text-ink focus:border-brand focus:bg-surface"
              >
                <option value="terjadwal">Terjadwal</option>
                <option value="berlangsung">Berlangsung</option>
                <option value="selesai">Selesai</option>
                <option value="dibatalkan">Dibatalkan</option>
              </select>
              <button
                type="submit"
                className="min-h-10 cursor-pointer rounded-xl bg-brand px-3.5 text-xs font-semibold text-brand-ink transition-colors hover:bg-brand-hover"
              >
                Update
              </button>
            </form>
          </div>
        </div>

        <nav
          aria-label="Tab detail event"
          className="mt-6 flex flex-wrap gap-2 border-t border-border pt-4"
        >
          {[
            { key: "jadwal", label: `Jadwal & Tim (${assignments.length})` },
            {
              key: "barang",
              label: `Barang Dibawa (${loans.length + externalItems.length})`,
            },
            { key: "keuangan", label: `Keuangan Event (${transactions.length})` },
          ].map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <Link
                key={tab.key}
                href={`/admin/event/${ev.id}?tab=${tab.key}`}
                className={`inline-flex min-h-10 items-center rounded-xl px-4 text-xs font-semibold transition-colors ${
                  isActive
                    ? "bg-gradient-to-r from-[#0088BD] to-[#0E5176] text-white shadow-xs"
                    : "border border-border bg-bg/60 text-ink-muted hover:bg-surface-muted hover:text-ink"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </header>

      {activeTab === "jadwal" && (
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
          {ev.notes && (
            <div className="rounded-xl border border-border bg-bg/60 px-4 py-3 text-sm text-ink">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Catatan Event
              </p>
              <p className="mt-1">{ev.notes}</p>
            </div>
          )}

          <AddAssignmentForm
            eventId={ev.id}
            closedReason={
              ev.status === "dibatalkan"
                ? "Event berstatus dibatalkan tidak dapat ditambahkan penugasan baru."
                : ev.status === "selesai"
                  ? "Waktu akhir event ini sudah selesai. Kru yang bertugas otomatis sudah bebas untuk event lainnya."
                  : null
            }
            employees={employeeAvailability}
          />

          {assignments.length === 0 ? (
            <StatePanel
              variant="empty"
              title="Belum ada karyawan ditugaskan"
              description="Tugaskan karyawan aktif di atas agar jadwal muncul di halaman Job Saya dan mereka dapat mencatat barang yang dibawa."
            />
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
              {assignments.map((row) => {
                const emp = profileMap.get(row.employee_id);
                return (
                  <li
                    key={row.id}
                    className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-ink">
                          {emp?.full_name ?? "Karyawan"}
                        </p>
                        {row.duty && row.duty.toUpperCase().includes("PIC") && (
                          <StatusBadge tone="success">PIC Barang</StatusBadge>
                        )}
                      </div>
                      <p className="text-xs text-ink-muted">
                        WA: {emp?.whatsapp_number ?? "-"}
                        {row.duty ? ` • ${row.duty}` : ""}
                      </p>
                    </div>
                    <ConfirmActionButton
                      action={removeEventAssignmentAction}
                      hiddenFields={{ assignment_id: row.id, event_id: ev.id }}
                      title="Hapus Penugasan?"
                      description={`${emp?.full_name ?? "Karyawan"} akan dihapus dari daftar tim event ini.`}
                      confirmLabel="Ya, Hapus"
                      tone="danger"
                      triggerAriaLabel={`Hapus penugasan ${emp?.full_name ?? "karyawan"}`}
                      triggerTitle="Hapus"
                      triggerClassName="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-danger-ink/25 bg-surface text-danger-ink hover:bg-danger-bg/60"
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 6h18" />
                        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                      </svg>
                    </ConfirmActionButton>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {activeTab === "barang" && (
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
          <AddEventLoanForm
            eventId={ev.id}
            items={availableItems}
            employees={activeEmployees}
          />

          {loans.length === 0 && externalItems.length === 0 ? (
            <StatePanel
              variant="empty"
              title="Belum ada barang dibawa untuk event ini"
              description="Admin atau karyawan (PIC) yang ditugaskan dapat menambahkan barang inventori maupun barang luar inventori untuk event ini."
            />
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
              {loans.map((loan) => {
                const pic = profileMap.get(loan.employee_id);
                const isReturned = Boolean(loan.returned_at);
                return (
                  <li
                    key={loan.id}
                    className="flex flex-col justify-between gap-3 px-4 py-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-ink">
                        {loan.items?.name ?? "Barang"}{" "}
                        <span className="tabular-nums text-brand">
                          &times;{loan.qty}
                        </span>
                      </p>
                      <p className="text-xs text-ink-muted">
                        Kode: {loan.items?.code ?? "-"} &bull; PIC:{" "}
                        {pic?.full_name ?? "Tim"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isReturned ? (
                        <StatusBadge
                          tone={
                            loan.return_condition === "rusak"
                              ? "danger"
                              : "success"
                          }
                        >
                          Kembali (
                          {loan.return_condition === "rusak" ? "Rusak" : "Baik"}
                          )
                        </StatusBadge>
                      ) : (
                        <>
                          <StatusBadge tone="warning">Dibawa</StatusBadge>
                          <form
                            action={returnLoanAction}
                            suppressHydrationWarning
                            className="flex items-center gap-1.5"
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
                            <input
                              type="hidden"
                              name="event_id"
                              value={ev.id}
                              suppressHydrationWarning
                            />
                            <select
                              name="return_condition"
                              defaultValue="baik"
                              aria-label="Kondisi kembali"
                              suppressHydrationWarning
                              className="min-h-9 rounded-lg border border-border bg-bg px-2 text-xs text-ink"
                            >
                              <option value="baik">Baik</option>
                              <option value="rusak">Rusak</option>
                            </select>
                            <button
                              type="submit"
                              className="min-h-9 cursor-pointer rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-ink hover:bg-surface-muted"
                            >
                              Tandai Kembali
                            </button>
                          </form>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}

              {externalItems.map((ext) => (
                <li
                  key={ext.id}
                  className="flex flex-col justify-between gap-3 px-4 py-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-ink">
                      {ext.name}{" "}
                      <span className="tabular-nums text-brand">
                        &times;{ext.qty}
                      </span>
                    </p>
                    {ext.note && (
                      <p className="text-xs text-ink-muted">{ext.note}</p>
                    )}
                  </div>
                  <ConfirmActionButton
                    action={removeEventExternalItemAction}
                    hiddenFields={{
                      external_item_id: ext.id,
                      event_id: ev.id,
                    }}
                    title="Hapus Barang Tambahan?"
                    description={`"${ext.name}" akan dihapus dari daftar alat event ini.`}
                    confirmLabel="Ya, Hapus"
                    tone="danger"
                    triggerAriaLabel={`Hapus barang ${ext.name}`}
                    triggerTitle="Hapus"
                    triggerClassName="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-danger-ink/25 bg-surface text-danger-ink hover:bg-danger-bg/60"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M3 6h18" />
                      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                    </svg>
                  </ConfirmActionButton>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {activeTab === "keuangan" && (
        <section className="space-y-5 rounded-2xl border border-border bg-surface p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-bg/60 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Uang Masuk (+)
              </p>
              <p className="mt-1.5 text-xl font-bold tabular-nums text-success-ink">
                {formatRupiah(totalMasuk)}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-bg/60 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Pengeluaran (&minus;)
              </p>
              <p className="mt-1.5 text-xl font-bold tabular-nums text-danger-ink">
                {formatRupiah(totalKeluar)}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-bg/60 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Laba Bersih Event
              </p>
              <p
                className={`mt-1.5 text-xl font-bold tabular-nums ${
                  labaBersih > 0
                    ? "text-success-ink"
                    : labaBersih < 0
                      ? "text-danger-ink"
                      : "text-ink"
                }`}
              >
                {formatRupiah(labaBersih)}
              </p>
            </div>
          </div>

          <AddEventTransactionForm eventId={ev.id} />

          {transactions.length === 0 ? (
            <StatePanel
              variant="empty"
              title="Belum ada catatan keuangan untuk event ini"
              description="Catat pembayaran dari klien (uang masuk) dan pengeluaran seperti gaji karyawan atau transportasi di atas."
            />
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
              {transactions.map((trx) => {
                const isIncome = trx.type === "masuk";
                return (
                  <li
                    key={trx.id}
                    className="flex flex-col justify-between gap-2 px-4 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <StatusBadge tone={isIncome ? "success" : "danger"}>
                          {trx.category}
                        </StatusBadge>
                        <span className="text-xs tabular-nums text-ink-muted">
                          {trx.transaction_date}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-ink">
                        {trx.description}
                      </p>
                    </div>
                    <p
                      className={`text-sm font-bold tabular-nums ${
                        isIncome ? "text-success-ink" : "text-danger-ink"
                      }`}
                    >
                      {isIncome ? "+" : "-"} {formatRupiah(Number(trx.amount))}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
