import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentSession } from "@/lib/supabase/auth";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { AdminPageHero } from "@/components/admin/page-hero";
import { KaryawanBorrowModal } from "@/components/karyawan/loan-forms";
import type { EventChecklistItem } from "@/components/karyawan/event-equipment-checklist";
import {
  EventEquipmentModal,
  EventEquipmentSummary,
} from "@/components/karyawan/event-equipment-modal";
import { formatWibTimeRange, getEffectiveEventStatus } from "@/lib/schedule";
import { fetchExternalItemsByEventIds } from "@/lib/supabase/external-items-db";
import {
  fetchChecklistSnapshotsByEventIds,
  type EventChecklistSnapshot,
} from "@/lib/supabase/checklist-db";
import type { ExternalEventItem } from "@/lib/external-items";

interface AssignmentEventRow {
  id: string;
  duty: string | null;
  events: {
    id: string;
    title: string;
    location_name: string;
    shareloc_url: string | null;
    starts_at: string;
    ends_at: string;
    notes: string | null;
    status: "terjadwal" | "berlangsung" | "selesai" | "dibatalkan";
  } | null;
}

interface ItemRow {
  id: string;
  code: string;
  name: string;
  total_qty: number;
  condition: "baik" | "rusak";
}

interface EventLoanRow {
  id: string;
  item_id: string;
  event_id: string | null;
  employee_id: string;
  qty: number;
  returned_at: string | null;
  return_condition: "baik" | "rusak" | null;
  items: { code: string; name: string } | null;
}

interface EventPicRow {
  event_id: string;
  employee_id: string;
  duty: string | null;
}

export default async function KaryawanJobPage() {
  const { user } = await getCurrentSession();
  const supabase = await createClient();

  if (!supabase || !user) {
    return (
      <StatePanel
        variant="error"
        title="Sesi tidak tersedia"
        description="Silakan masuk kembali untuk melihat jadwal job event kamu."
      />
    );
  }

  const reader = createAdminClient() ?? supabase;

  const [assignmentsRes, itemsRes, activeLoansAllRes] = await Promise.all([
    supabase
      .from("event_assignments")
      .select(
        "id, duty, events (id, title, location_name, shareloc_url, starts_at, ends_at, notes, status)"
      )
      .eq("employee_id", user.id)
      .returns<AssignmentEventRow[]>(),
    supabase
      .from("items")
      .select("id, code, name, total_qty, condition")
      .eq("condition", "baik")
      .order("name", { ascending: true })
      .returns<ItemRow[]>(),
    reader
      .from("loans")
      .select("item_id, qty")
      .is("returned_at", null)
      .returns<{ item_id: string; qty: number }[]>(),
  ]);

  if (assignmentsRes.error) {
    return (
      <StatePanel
        variant="error"
        title="Gagal memuat jadwal job"
        description={assignmentsRes.error.message}
      />
    );
  }

  const assignedEvents = (assignmentsRes.data ?? [])
    .filter((row) => row.events !== null)
    .sort(
      (a, b) =>
        new Date(a.events!.starts_at).getTime() -
        new Date(b.events!.starts_at).getTime()
    );

  const outByItem = new Map<string, number>();
  for (const loan of activeLoansAllRes.data ?? []) {
    outByItem.set(loan.item_id, (outByItem.get(loan.item_id) ?? 0) + loan.qty);
  }

  const availableItems = (itemsRes.data ?? []).map((item) => ({
    id: item.id,
    code: item.code,
    name: item.name,
    available: Math.max(item.total_qty - (outByItem.get(item.id) ?? 0), 0),
  }));

  const assignedEventIds = assignedEvents.map((r) => r.events!.id);

  let eventLoansAll: EventLoanRow[] = [];
  let externalByEvent = new Map<string, ExternalEventItem[]>();
  let checklistByEvent = new Map<string, EventChecklistSnapshot>();
  const picMap = new Map<string, string>();
  const teamNamesByEvent = new Map<string, string[]>();
  let profileMap = new Map<string, string>();

  if (assignedEventIds.length > 0) {
    const eventNoteInputs = assignedEvents.map((r) => ({
      id: r.events!.id,
      notes: r.events!.notes,
    }));
    const [loansRes, allAssignmentsRes, profilesRes, extMap, checkMap] =
      await Promise.all([
        reader
          .from("loans")
          .select(
            "id, item_id, event_id, employee_id, qty, returned_at, return_condition, items (code, name)"
          )
          .in("event_id", assignedEventIds)
          .order("borrowed_at", { ascending: true })
          .returns<EventLoanRow[]>(),
        reader
          .from("event_assignments")
          .select("event_id, employee_id, duty")
          .in("event_id", assignedEventIds)
          .returns<EventPicRow[]>(),
        reader
          .from("profiles")
          .select("id, full_name")
          .returns<{ id: string; full_name: string }[]>(),
        fetchExternalItemsByEventIds(reader, eventNoteInputs),
        fetchChecklistSnapshotsByEventIds(reader, eventNoteInputs),
      ]);

    eventLoansAll = loansRes.data ?? [];
    externalByEvent = extMap;
    checklistByEvent = checkMap;
    profileMap = new Map(
      (profilesRes.data ?? []).map((p) => [p.id, p.full_name])
    );

    for (const row of allAssignmentsRes.data ?? []) {
      const name = profileMap.get(row.employee_id) ?? "Tim";
      const list = teamNamesByEvent.get(row.event_id) ?? [];
      list.push(name);
      teamNamesByEvent.set(row.event_id, list);

      if (row.duty && row.duty.toUpperCase().includes("PIC")) {
        if (!picMap.has(row.event_id)) {
          picMap.set(row.event_id, name);
        }
      }
    }
  }

  const preparedEvents = assignedEvents
    .map((row) => {
      const ev = row.events!;
      const effectiveStatus = getEffectiveEventStatus(ev);
      const isPic = Boolean(row.duty && row.duty.toUpperCase().includes("PIC"));
      const eventLoans = eventLoansAll.filter((l) => l.event_id === ev.id);
      const eventExternals = externalByEvent.get(ev.id) ?? [];
      const checkSnap = checklistByEvent.get(ev.id);

      const checklistItems: EventChecklistItem[] = [
        ...eventLoans.map((l) => ({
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
        ...eventExternals.map((ext) => {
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

      const hasUnreturnedItems = checklistItems.some((item) => !item.returned);
      const shouldShow =
        effectiveStatus !== "selesai" || (isPic && hasUnreturnedItems);

      return {
        row,
        ev,
        effectiveStatus,
        isPic,
        checklistItems,
        shouldShow,
      };
    })
    .filter((entry) => entry.shouldShow);

  const activeJobsCount = preparedEvents.filter(
    (entry) =>
      entry.effectiveStatus === "terjadwal" ||
      entry.effectiveStatus === "berlangsung"
  ).length;

  const picJobsCount = preparedEvents.filter((entry) => entry.isPic).length;

  return (
    <div className="space-y-6">
      <AdminPageHero
        section="Operasional"
        title="Job Saya"
        description="Daftar event aktif yang ditugaskan kepada kamu beserta jadwal WIB, lokasi sharelok, rekan tim, dan daftar alat."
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
            <rect width="18" height="18" x="3" y="4" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
        }
        stats={[
          {
            label: "Total Job",
            value: preparedEvents.length,
            hint: "Event yang tampil saat ini",
            tone: "brand",
          },
          {
            label: "Job Aktif",
            value: activeJobsCount,
            hint: "Terjadwal & berlangsung",
            tone: "warning",
          },
          {
            label: "Sebagai PIC Barang",
            value: picJobsCount,
            hint: "Penanggung jawab alat",
            tone: "success",
          },
        ]}
      />

      {preparedEvents.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
          <StatePanel
            variant="empty"
            title="Belum ada penugasan event aktif"
            description="Jika admin menugaskan kamu ke sebuah event, jadwal, rekan tim, dan link lokasi akan tampil di sini."
          />
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {preparedEvents.map(
            ({ row, ev, effectiveStatus, isPic, checklistItems }) => {
            const picName = picMap.get(ev.id);
            const teamNames = teamNamesByEvent.get(ev.id) ?? [];

            const startDateObj = new Date(ev.starts_at);
            const dayNum = startDateObj.toLocaleDateString("id-ID", {
              day: "2-digit",
              timeZone: "Asia/Jakarta",
            });
            const monthShort = startDateObj
              .toLocaleDateString("id-ID", {
                month: "short",
                timeZone: "Asia/Jakarta",
              })
              .toUpperCase();

            return (
              <li
                key={row.id}
                id={`event-${ev.id}`}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_4px_16px_rgba(15,23,42,0.05)] transition-all duration-150 hover:border-brand/35 hover:shadow-[0_8px_22px_rgba(14,81,118,0.09)]"
              >
                <div>
                  <div className="flex items-start gap-3 border-b border-border bg-gradient-to-br from-[#F0F7FB] via-[#F7FBFE] to-[#FFFFFF] p-4">
                    <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-brand/20 bg-surface text-brand shadow-xs">
                      <span className="text-base leading-none font-bold tabular-nums">
                        {dayNum}
                      </span>
                      <span className="mt-0.5 text-[10px] font-semibold tracking-wider text-ink-muted">
                        {monthShort}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="truncate text-base font-bold text-ink">
                          {ev.title}
                        </h2>
                        <StatusBadge
                          tone={
                            effectiveStatus === "dibatalkan"
                              ? "danger"
                              : effectiveStatus === "selesai" ||
                                  effectiveStatus === "berlangsung"
                                ? "success"
                                : "warning"
                          }
                        >
                          {effectiveStatus}
                        </StatusBadge>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isPic ? (
                          <StatusBadge tone="success">
                            PIC Barang Event
                          </StatusBadge>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                            {row.duty || "Kru"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4 p-4">
                    <dl className="space-y-2.5 text-xs">
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-ink-muted">
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            className="h-3.5 w-3.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <circle cx="12" cy="12" r="10" />
                            <polyline points="12 6 12 12 16 14" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <dt className="text-[11px] font-medium text-ink-muted">
                            Jadwal (WIB)
                          </dt>
                          <dd className="font-semibold tabular-nums text-ink">
                            {formatWibTimeRange(ev.starts_at, ev.ends_at)}
                          </dd>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-ink-muted">
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            className="h-3.5 w-3.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                            <circle cx="12" cy="10" r="3" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <dt className="text-[11px] font-medium text-ink-muted">
                            Tempat
                          </dt>
                          <dd className="font-semibold text-ink">
                            {ev.location_name}
                          </dd>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-ink-muted">
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            className="h-3.5 w-3.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                            <circle cx="9" cy="7" r="4" />
                            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <dt className="text-[11px] font-medium text-ink-muted">
                            Tim ({teamNames.length} orang)
                            {picName && !isPic ? ` • PIC: ${picName}` : ""}
                          </dt>
                          <dd className="mt-0.5 flex flex-wrap gap-1">
                            {teamNames.map((memberName, idx) => (
                              <span
                                key={`${ev.id}-m-${idx}`}
                                className="rounded-md border border-border bg-bg px-2 py-0.5 text-[11px] font-medium text-ink"
                              >
                                {memberName}
                              </span>
                            ))}
                          </dd>
                        </div>
                      </div>
                    </dl>

                    <EventEquipmentSummary
                      eventStatus={effectiveStatus}
                      items={checklistItems}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 border-t border-border bg-bg/40 p-4">
                  {ev.shareloc_url && (
                    <a
                      href={ev.shareloc_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink shadow-xs transition-colors duration-150 hover:bg-accent-hover"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="h-4 w-4 shrink-0"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                        <circle cx="12" cy="10" r="3" />
                      </svg>
                      <span>Buka Lokasi di Peta</span>
                    </a>
                  )}
                  <EventEquipmentModal
                    eventId={ev.id}
                    eventTitle={ev.title}
                    eventStatus={effectiveStatus}
                    items={checklistItems}
                    canCheck={isPic && effectiveStatus !== "dibatalkan"}
                    showReturnControls={effectiveStatus !== "dibatalkan"}
                    buttonLabel="Detail & Checklist Barang"
                    extraFooterAction={
                      isPic &&
                      effectiveStatus !== "dibatalkan" &&
                      effectiveStatus !== "selesai" ? (
                        <KaryawanBorrowModal
                          items={availableItems}
                          fixedEventId={ev.id}
                          fixedEventTitle={ev.title}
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
      )}
    </div>
  );
}
