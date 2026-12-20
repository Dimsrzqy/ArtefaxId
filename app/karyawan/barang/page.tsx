import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentSession } from "@/lib/supabase/auth";
import { returnLoanAction } from "@/app/actions/loans";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { AdminPageHero } from "@/components/admin/page-hero";
import { KaryawanBorrowModal } from "@/components/karyawan/loan-forms";
import type { EventChecklistItem } from "@/components/karyawan/event-equipment-checklist";
import {
  EventEquipmentModal,
  EventEquipmentSummary,
} from "@/components/karyawan/event-equipment-modal";
import { fetchExternalItemsByEventIds } from "@/lib/supabase/external-items-db";
import { fetchChecklistSnapshotsByEventIds } from "@/lib/supabase/checklist-db";
import { getEffectiveEventStatus } from "@/lib/schedule";
import type { ExternalEventItem } from "@/lib/external-items";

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
    id: string;
    title: string;
    starts_at: string;
    ends_at: string;
    notes: string | null;
    status: "terjadwal" | "berlangsung" | "selesai" | "dibatalkan";
  } | null;
}

interface EventLoanFullRow {
  id: string;
  item_id: string;
  event_id: string | null;
  qty: number;
  returned_at: string | null;
  return_condition: "baik" | "rusak" | null;
  items: { code: string; name: string } | null;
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
          "id, item_id, event_id, qty, borrowed_at, planned_return_at, items (code, name, category), events (id, title, starts_at, ends_at, notes, status)"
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
  const eventLoans = loans.filter((l) => Boolean(l.event_id));
  const personalLoans = loans.filter((l) => !l.event_id);
  const totalBorrowedUnits = loans.reduce((sum, l) => sum + l.qty, 0);

  const groupedEventLoans = Array.from(
    eventLoans.reduce((map, loan) => {
      const eventId = loan.event_id!;
      const existing = map.get(eventId);
      if (existing) {
        existing.loans.push(loan);
        existing.totalUnits += loan.qty;
        if (
          new Date(loan.borrowed_at).getTime() <
          new Date(existing.earliestBorrowedAt).getTime()
        ) {
          existing.earliestBorrowedAt = loan.borrowed_at;
        }
      } else {
        map.set(eventId, {
          eventId,
          eventTitle: loan.events?.title ?? "Event",
          eventMeta: loan.events,
          loans: [loan],
          totalUnits: loan.qty,
          earliestBorrowedAt: loan.borrowed_at,
        });
      }
      return map;
    }, new Map<string, { eventId: string; eventTitle: string; eventMeta: LoanRow["events"]; loans: LoanRow[]; totalUnits: number; earliestBorrowedAt: string }>())
  ).map(([, group]) => group);

  const groupedEventIds = groupedEventLoans.map((g) => g.eventId);
  let allEventLoansRows: EventLoanFullRow[] = [];
  let externalByEvent = new Map<string, ExternalEventItem[]>();
  let checklistByEvent = new Map<
    string,
    Awaited<ReturnType<typeof fetchChecklistSnapshotsByEventIds>> extends Map<
      string,
      infer V
    >
      ? V
      : never
  >();

  if (groupedEventIds.length > 0) {
    const eventNoteInputs = groupedEventLoans.map((g) => ({
      id: g.eventId,
      notes: g.eventMeta?.notes ?? null,
    }));
    const [fullLoansRes, extMap, checkMap] = await Promise.all([
      reader
        .from("loans")
        .select("id, item_id, event_id, qty, returned_at, return_condition, items (code, name)")
        .in("event_id", groupedEventIds)
        .order("borrowed_at", { ascending: true })
        .returns<EventLoanFullRow[]>(),
      fetchExternalItemsByEventIds(reader, eventNoteInputs),
      fetchChecklistSnapshotsByEventIds(reader, eventNoteInputs),
    ]);
    allEventLoansRows = fullLoansRes.data ?? [];
    externalByEvent = extMap;
    checklistByEvent = checkMap;
  }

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
  const picEventIds = new Set(myEvents.map((e) => e.id));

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
        <div className="space-y-6">
          {groupedEventLoans.length > 0 && (
            <section className="space-y-3">
              <div>
                <h2 className="text-sm font-bold text-ink">
                  Barang Event ({groupedEventLoans.length} event &bull;{" "}
                  {eventLoans.length} item)
                </h2>
                <p className="text-xs text-ink-muted">
                  Klik Buka Checklist Event untuk menandai barang siap atau
                  sudah kembali.
                </p>
              </div>
              <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {groupedEventLoans.map((group) => {
                  const isPicForEvent = picEventIds.has(group.eventId);
                  const effectiveStatus = group.eventMeta
                    ? getEffectiveEventStatus(group.eventMeta)
                    : "terjadwal";
                  const checkSnap = checklistByEvent.get(group.eventId);
                  const groupFullLoans = allEventLoansRows.filter(
                    (l) => l.event_id === group.eventId
                  );
                  const groupExternals =
                    externalByEvent.get(group.eventId) ?? [];

                  const checklistItems: EventChecklistItem[] = [
                    ...groupFullLoans.map((l) => ({
                      targetType: "loan" as const,
                      targetId: l.id,
                      itemId: l.item_id,
                      code: l.items?.code ?? null,
                      name: l.items?.name ?? "Barang",
                      qty: l.qty,
                      note: null,
                      ready: Boolean(checkSnap?.readyLoanIds.has(l.id)),
                      returned: Boolean(l.returned_at),
                      returnCondition: l.return_condition,
                    })),
                    ...groupExternals.map((ext) => {
                      const ret = checkSnap?.returnedExternalMap.get(ext.id);
                      return {
                        targetType: "external" as const,
                        targetId: ext.id,
                        code: null,
                        name: ext.name,
                        qty: ext.qty,
                        note: ext.note,
                        ready: Boolean(checkSnap?.readyExternalIds.has(ext.id)),
                        returned: Boolean(ret),
                        returnCondition: ret?.condition ?? null,
                      };
                    }),
                  ];

                  const statusTone =
                    effectiveStatus === "dibatalkan"
                      ? "danger"
                      : effectiveStatus === "selesai" ||
                          effectiveStatus === "berlangsung"
                        ? "success"
                        : "warning";

                  const previewLoans = group.loans.slice(0, 3);
                  const remainingCount = Math.max(group.loans.length - 3, 0);

                  return (
                    <li
                      key={group.eventId}
                      className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_4px_16px_rgba(15,23,42,0.05)] transition-all duration-150 hover:border-brand/35 hover:shadow-[0_8px_22px_rgba(14,81,118,0.09)]"
                    >
                      <div>
                        <div className="flex items-start gap-3 border-b border-border bg-gradient-to-br from-[#F0F7FB] via-[#F7FBFE] to-[#FFFFFF] p-4">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-brand/20 bg-surface text-brand shadow-xs">
                            <svg
                              aria-hidden="true"
                              viewBox="0 0 24 24"
                              className="h-5 w-5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <rect width="18" height="18" x="3" y="4" rx="2" />
                              <path d="M16 2v4M8 2v4M3 10h18" />
                            </svg>
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="truncate text-base font-bold text-ink">
                                {group.eventTitle}
                              </h3>
                              <StatusBadge tone={statusTone}>
                                {effectiveStatus}
                              </StatusBadge>
                            </div>
                            <p className="text-[11px] font-medium text-ink-muted">
                              {isPicForEvent
                                ? "Kamu PIC Barang Event"
                                : "Dikelola oleh PIC event"}{" "}
                              &bull;{" "}
                              <span className="tabular-nums">
                                {group.totalUnits} unit
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="space-y-3.5 p-4">
                          <div className="space-y-2 text-xs">
                            <div className="flex items-center gap-2 text-ink-muted">
                              <svg
                                aria-hidden="true"
                                viewBox="0 0 24 24"
                                className="h-3.5 w-3.5 shrink-0"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <circle cx="12" cy="12" r="10" />
                                <polyline points="12 6 12 12 16 14" />
                              </svg>
                              <span className="tabular-nums">
                                Diambil{" "}
                                <strong className="font-semibold text-ink">
                                  {new Date(
                                    group.earliestBorrowedAt
                                  ).toLocaleString("id-ID", {
                                    dateStyle: "medium",
                                    timeStyle: "short",
                                    timeZone: "Asia/Jakarta",
                                  })}{" "}
                                  WIB
                                </strong>
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {previewLoans.map((l) => (
                                <span
                                  key={l.id}
                                  className="rounded-md border border-border bg-bg px-2 py-0.5 text-[11px] font-medium text-ink"
                                >
                                  {l.items?.name ?? "Barang"}
                                </span>
                              ))}
                              {remainingCount > 0 && (
                                <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[11px] font-semibold tabular-nums text-ink-muted">
                                  +{remainingCount} lainnya
                                </span>
                              )}
                            </div>
                          </div>

                          <EventEquipmentSummary
                            eventStatus={effectiveStatus}
                            items={checklistItems}
                          />
                        </div>
                      </div>

                      <div className="border-t border-border bg-bg/40 p-4">
                        <EventEquipmentModal
                          eventId={group.eventId}
                          eventTitle={group.eventTitle}
                          eventStatus={effectiveStatus}
                          items={checklistItems}
                          canCheck={
                            isPicForEvent && effectiveStatus !== "dibatalkan"
                          }
                          showReturnControls={effectiveStatus !== "dibatalkan"}
                          buttonLabel={
                            isPicForEvent
                              ? "Buka Checklist Event"
                              : "Detail Barang Event"
                          }
                          extraFooterAction={
                            isPicForEvent &&
                            effectiveStatus !== "dibatalkan" &&
                            effectiveStatus !== "selesai" ? (
                              <KaryawanBorrowModal
                                items={availableItems}
                                fixedEventId={group.eventId}
                                fixedEventTitle={group.eventTitle}
                                buttonLabel="Tambah Barang"
                                compact
                              />
                            ) : null
                          }
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {personalLoans.length > 0 && (
            <section className="space-y-3">
              <div>
                <h2 className="text-sm font-bold text-ink">
                  Barang Non-Event ({personalLoans.length} item)
                </h2>
                <p className="text-xs text-ink-muted">
                  Tandai kembali beserta kondisinya setelah selesai dipakai.
                </p>
              </div>
              <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {personalLoans.map((loan) => (
                  <li
                    key={loan.id}
                    className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_4px_16px_rgba(15,23,42,0.05)] transition-all duration-150 hover:border-brand/35 hover:shadow-[0_8px_22px_rgba(14,81,118,0.09)]"
                  >
                    <div>
                      <div className="flex items-start gap-3 border-b border-border bg-gradient-to-br from-[#F0F7FB] via-[#F7FBFE] to-[#FFFFFF] p-4">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-brand/20 bg-surface text-brand shadow-xs">
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            className="h-5 w-5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                            <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
                          </svg>
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="truncate text-base font-bold text-ink">
                              {loan.items?.name ?? "Barang Inventori"}
                            </p>
                            <StatusBadge tone="warning">
                              Dibawa ({loan.qty})
                            </StatusBadge>
                          </div>
                          <span className="inline-block rounded border border-border bg-surface px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-brand">
                            {loan.items?.code ?? "-"}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 px-4 pt-3.5 text-xs text-ink-muted">
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          className="h-3.5 w-3.5 shrink-0"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <circle cx="12" cy="12" r="10" />
                          <polyline points="12 6 12 12 16 14" />
                        </svg>
                        <span className="tabular-nums">
                          Diambil{" "}
                          <strong className="font-semibold text-ink">
                            {new Date(loan.borrowed_at).toLocaleString(
                              "id-ID",
                              {
                                dateStyle: "medium",
                                timeStyle: "short",
                                timeZone: "Asia/Jakarta",
                              }
                            )}{" "}
                            WIB
                          </strong>
                        </span>
                      </div>
                    </div>

                    <form
                      action={returnLoanAction}
                      suppressHydrationWarning
                      className="mt-3.5 space-y-2 border-t border-border bg-bg/40 p-4"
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
                        name="return_notes"
                        type="text"
                        placeholder="Catatan kembali (opsional)"
                        suppressHydrationWarning
                        className="min-h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs text-ink placeholder:text-ink-muted/70 focus:border-brand"
                      />
                      <div className="grid grid-cols-[1fr_auto] gap-2">
                        <select
                          name="return_condition"
                          defaultValue="baik"
                          aria-label="Kondisi saat kembali"
                          suppressHydrationWarning
                          className="min-h-10 cursor-pointer rounded-xl border border-border bg-surface px-3 text-xs font-medium text-ink focus:border-brand"
                        >
                          <option value="baik">Kondisi Baik</option>
                          <option value="rusak">Kondisi Rusak</option>
                        </select>
                        <button
                          type="submit"
                          suppressHydrationWarning
                          className="min-h-10 cursor-pointer rounded-xl bg-brand px-4 text-xs font-semibold text-brand-ink shadow-xs transition-colors hover:bg-brand-hover"
                        >
                          Kembalikan
                        </button>
                      </div>
                    </form>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
