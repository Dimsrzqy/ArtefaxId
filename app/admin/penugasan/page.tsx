import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { removeAllEventAssignmentsAction } from "@/app/actions/events";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { Pagination, paginateList } from "@/components/ui/pagination";
import { AdminPageHero } from "@/components/admin/page-hero";
import {
  TableToolbar,
  type TableViewMode,
} from "@/components/admin/table-toolbar";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import {
  AddAssignmentModal,
  type AssignableEmployeeOption,
  type AssignableEventOption,
  type AssignableInventoryOption,
  type ExistingAssignmentSchedule,
} from "@/components/admin/add-assignment-modal";
import {
  AssignmentDetailModal,
  type AssignmentExternalEquipment,
  type AssignmentInventoryEquipment,
  type AssignmentTeamMember,
} from "@/components/admin/assignment-detail-modal";
import {
  buildEventAssignmentWhatsappUrl,
  formatWibTimeRange,
  getEffectiveEventStatus,
  isEventFinished,
  type ScheduledEventWindow,
  type WhatsappEquipmentLine,
} from "@/lib/schedule";
import { syncExpiredEventsStatus } from "@/lib/supabase/events-sync";
import { splitEventNotesAndExternalItems } from "@/lib/external-items";
import { fetchExternalItemsByEventIds } from "@/lib/supabase/external-items-db";
import { fetchChecklistSnapshotsByEventIds } from "@/lib/supabase/checklist-db";

interface EventWithClient extends ScheduledEventWindow {
  shareloc_url: string | null;
  notes: string | null;
  clients: { name: string; contact: string | null } | null;
}

interface AssignmentListRow {
  id: string;
  event_id: string;
  employee_id: string;
  duty: string | null;
  created_at: string;
}

interface ItemRow {
  id: string;
  code: string;
  name: string;
  total_qty: number;
  condition: "baik" | "rusak";
}

interface LoanWithItemRow {
  id: string;
  item_id: string;
  event_id: string | null;
  qty: number;
  returned_at: string | null;
  return_condition: "baik" | "rusak" | null;
  items: { code: string; name: string } | null;
}

export default async function AdminPenugasanPage({
  searchParams,
}: {
  searchParams?: Promise<{
    page?: string;
    q?: string;
    status?: string;
    view?: string;
  }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const query = resolvedParams.q?.trim().toLowerCase() ?? "";
  const statusFilter = resolvedParams.status ?? "all";
  const viewMode: TableViewMode =
    resolvedParams.view === "card" ? "card" : "list";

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

  const [eventsRes, assignmentsRes, profilesRes, itemsRes, loansRes] =
    await Promise.all([
      supabase
        .from("events")
        .select(
          "id, title, location_name, shareloc_url, starts_at, ends_at, notes, status, clients (name, contact)"
        )
        .order("starts_at", { ascending: false })
        .returns<EventWithClient[]>(),
      supabase
        .from("event_assignments")
        .select("id, event_id, employee_id, duty, created_at")
        .order("created_at", { ascending: true })
        .returns<AssignmentListRow[]>(),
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
        .returns<ItemRow[]>(),
      supabase
        .from("loans")
        .select(
          "id, item_id, event_id, qty, returned_at, return_condition, items (code, name)"
        )
        .order("borrowed_at", { ascending: true })
        .returns<LoanWithItemRow[]>(),
    ]);

  if (eventsRes.error || assignmentsRes.error) {
    return (
      <StatePanel
        variant="error"
        title="Gagal memuat data penugasan"
        description={
          eventsRes.error?.message ??
          assignmentsRes.error?.message ??
          "Terjadi kesalahan saat membaca data."
        }
      />
    );
  }

  const rawEvents = eventsRes.data ?? [];
  const eventNoteInputs = rawEvents.map((e) => ({ id: e.id, notes: e.notes }));
  const [externalByEvent, checklistByEvent] = await Promise.all([
    fetchExternalItemsByEventIds(supabase, eventNoteInputs),
    fetchChecklistSnapshotsByEventIds(supabase, eventNoteInputs),
  ]);

  const allEvents = rawEvents.map((ev) => ({
    ...ev,
    notes: splitEventNotesAndExternalItems(ev.notes).cleanNotes,
    status: getEffectiveEventStatus(ev),
  }));
  const allAssignments = assignmentsRes.data ?? [];
  const allProfiles = profilesRes.data ?? [];
  const allLoans = loansRes.data ?? [];

  const outByItemId = new Map<string, number>();
  const loansByEvent = new Map<string, AssignmentInventoryEquipment[]>();
  for (const loan of allLoans) {
    if (!loan.returned_at) {
      outByItemId.set(
        loan.item_id,
        (outByItemId.get(loan.item_id) ?? 0) + loan.qty
      );
    }
    if (loan.event_id) {
      const snap = checklistByEvent.get(loan.event_id);
      const list = loansByEvent.get(loan.event_id) ?? [];
      list.push({
        loan_id: loan.id,
        item_id: loan.item_id,
        code: loan.items?.code ?? "-",
        name: loan.items?.name ?? "Barang",
        qty: loan.qty,
        ready: Boolean(snap?.readyLoanIds.has(loan.id)),
        returned: Boolean(loan.returned_at),
        return_condition: loan.return_condition,
      });
      loansByEvent.set(loan.event_id, list);
    }
  }

  const availableInventory: AssignableInventoryOption[] = (
    itemsRes.data ?? []
  ).map((item) => ({
    id: item.id,
    code: item.code,
    name: item.name,
    available:
      item.condition === "rusak"
        ? 0
        : Math.max(item.total_qty - (outByItemId.get(item.id) ?? 0), 0),
  }));

  const eventMap = new Map(allEvents.map((ev) => [ev.id, ev]));
  const profileMap = new Map(allProfiles.map((p) => [p.id, p]));

  const picNameByEvent = new Map<string, string>();
  const teamByEvent = new Map<string, AssignmentTeamMember[]>();

  for (const row of allAssignments) {
    const emp = profileMap.get(row.employee_id);
    const isPic = Boolean(row.duty && row.duty.toUpperCase().includes("PIC"));
    if (isPic && emp && !picNameByEvent.has(row.event_id)) {
      picNameByEvent.set(row.event_id, emp.full_name);
    }

    const list = teamByEvent.get(row.event_id) ?? [];
    list.push({
      id: row.id,
      employee_id: row.employee_id,
      full_name: emp?.full_name ?? "Karyawan",
      whatsapp_number: emp?.whatsapp_number ?? "-",
      is_pic: isPic,
      duty: isPic ? "PIC Barang" : "Kru",
    });
    teamByEvent.set(row.event_id, list);
  }

  for (const members of teamByEvent.values()) {
    members.sort((a, b) => Number(b.is_pic) - Number(a.is_pic));
  }

  const activeEmployees: AssignableEmployeeOption[] = allProfiles
    .filter((p) => p.role === "karyawan" && p.status === "aktif")
    .map((p) => ({
      id: p.id,
      full_name: p.full_name,
      whatsapp_number: p.whatsapp_number,
    }));

  const assignableEvents: AssignableEventOption[] = allEvents
    .filter((ev) => ev.status !== "dibatalkan" && !isEventFinished(ev))
    .map((ev) => ({
      id: ev.id,
      title: ev.title,
      location_name: ev.location_name,
      starts_at: ev.starts_at,
      ends_at: ev.ends_at,
      status: ev.status,
      client_name: ev.clients?.name ?? null,
      current_pic_name: picNameByEvent.get(ev.id) ?? null,
    }));

  const existingScheduleData: ExistingAssignmentSchedule[] = [];
  for (const row of allAssignments) {
    const ev = eventMap.get(row.event_id);
    if (!ev) continue;
    existingScheduleData.push({
      event_id: row.event_id,
      employee_id: row.employee_id,
      event: {
        id: ev.id,
        title: ev.title,
        location_name: ev.location_name,
        starts_at: ev.starts_at,
        ends_at: ev.ends_at,
        status: ev.status,
      },
    });
  }

  const upcomingEvents = allEvents.filter(
    (ev) => ev.status === "terjadwal" || ev.status === "berlangsung"
  );
  const unassignedUpcomingCount = upcomingEvents.filter(
    (ev) => (teamByEvent.get(ev.id)?.length ?? 0) === 0
  ).length;
  const distinctAssignedEmployees = new Set(
    allAssignments
      .filter((a) => {
        const ev = eventMap.get(a.event_id);
        return ev && ev.status !== "dibatalkan" && !isEventFinished(ev);
      })
      .map((a) => a.employee_id)
  ).size;

  const assignedEventRows = allEvents
    .map((ev) => {
      const teamMembers = teamByEvent.get(ev.id) ?? [];
      const inventoryEquipment = loansByEvent.get(ev.id) ?? [];
      const snap = checklistByEvent.get(ev.id);
      const externalEquipment: AssignmentExternalEquipment[] = (
        externalByEvent.get(ev.id) ?? []
      ).map((item) => {
        const ret = snap?.returnedExternalMap.get(item.id);
        return {
          id: item.id,
          name: item.name,
          qty: item.qty,
          note: item.note,
          ready: Boolean(snap?.readyExternalIds.has(item.id)),
          returned: Boolean(ret),
          return_condition: ret?.condition ?? null,
        };
      });
      return {
        event: ev,
        teamMembers,
        inventoryEquipment,
        externalEquipment,
      };
    })
    .filter(
      (item) =>
        item.teamMembers.length > 0 ||
        item.inventoryEquipment.length > 0 ||
        item.externalEquipment.length > 0
    );

  const scheduledAssignedCount = assignedEventRows.filter(
    (r) => r.event.status === "terjadwal"
  ).length;
  const ongoingAssignedCount = assignedEventRows.filter(
    (r) => r.event.status === "berlangsung"
  ).length;
  const completedAssignedCount = assignedEventRows.filter(
    (r) => r.event.status === "selesai"
  ).length;

  const filtered = assignedEventRows.filter(
    ({ event: ev, teamMembers, inventoryEquipment, externalEquipment }) => {
      const matchStatus = statusFilter === "all" || ev.status === statusFilter;
      const matchQuery =
        !query ||
        ev.title.toLowerCase().includes(query) ||
        ev.location_name.toLowerCase().includes(query) ||
        (ev.clients?.name?.toLowerCase().includes(query) ?? false) ||
        teamMembers.some((m) => m.full_name.toLowerCase().includes(query)) ||
        inventoryEquipment.some((i) => i.name.toLowerCase().includes(query)) ||
        externalEquipment.some(
          (i) =>
            i.name.toLowerCase().includes(query) ||
            (i.note?.toLowerCase().includes(query) ?? false)
        );
      return matchStatus && matchQuery;
    }
  );

  const { pagedItems, currentPage, totalItems } = paginateList(
    filtered,
    resolvedParams.page,
    15
  );

  return (
    <div className="space-y-6">
      <AdminPageHero
        section="Operasional"
        title="Penugasan Event"
        description="Daftar event beserta tim karyawan dan alat yang dibawa. Kirim ringkasan acara, lokasi, tim, dan alat langsung ke grup WhatsApp."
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
            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
            <rect width="8" height="4" x="8" y="2" rx="1" />
            <path d="m9 14 2 2 4-4" />
          </svg>
        }
        rightSlot={
          <AddAssignmentModal
            events={assignableEvents}
            employees={activeEmployees}
            existingAssignments={existingScheduleData}
            inventoryItems={availableInventory}
          />
        }
        stats={[
          {
            label: "Event Ditugaskan",
            value: assignedEventRows.length,
            hint: "Event dengan tim / alat",
            tone: "brand",
          },
          {
            label: "Event Aktif",
            value: upcomingEvents.length,
            hint: "Terjadwal & berlangsung",
            tone: "accent",
          },
          {
            label: "Belum Ada Tim",
            value: unassignedUpcomingCount,
            hint: "Event aktif tanpa kru",
            tone: unassignedUpcomingCount > 0 ? "warning" : "success",
          },
          {
            label: "Karyawan Bertugas",
            value: distinctAssignedEmployees,
            hint: `Dari ${activeEmployees.length} karyawan aktif`,
            tone: "success",
          },
        ]}
      />

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <TableToolbar
          basePath="/admin/penugasan"
          searchPlaceholder="Cari nama event, lokasi, karyawan, atau nama alat..."
          currentQuery={resolvedParams.q ?? ""}
          currentFilter={statusFilter}
          enableViewToggle
          currentView={viewMode}
          filters={[
            {
              value: "all",
              label: "Semua Event",
              count: assignedEventRows.length,
            },
            {
              value: "terjadwal",
              label: "Terjadwal",
              count: scheduledAssignedCount,
            },
            {
              value: "berlangsung",
              label: "Berlangsung",
              count: ongoingAssignedCount,
            },
            {
              value: "selesai",
              label: "Selesai",
              count: completedAssignedCount,
            },
          ]}
        />

        {filtered.length === 0 ? (
          <div className="p-6">
            <StatePanel
              variant="empty"
              title={
                assignedEventRows.length === 0
                  ? "Belum ada event yang diberi penugasan"
                  : "Tidak ada penugasan event yang sesuai filter"
              }
              description={
                assignedEventRows.length === 0
                  ? "Buat event di menu Event terlebih dahulu, lalu tekan Tambah Penugasan di atas untuk memilih karyawan dan alat yang dibawa."
                  : "Coba ubah filter status atau kata kunci pencarian Anda."
              }
            />
          </div>
        ) : viewMode === "card" ? (
          <>
            <ul className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
              {pagedItems.map(
                ({
                  event: ev,
                  teamMembers,
                  inventoryEquipment,
                  externalEquipment,
                }) => {
                  const statusTone =
                    ev.status === "selesai" || ev.status === "berlangsung"
                      ? "success"
                      : ev.status === "dibatalkan"
                        ? "danger"
                        : "warning";

                  const equipmentLines: WhatsappEquipmentLine[] = [
                    ...inventoryEquipment.map((i) => ({
                      name: i.name,
                      qty: i.qty,
                      note: null,
                    })),
                    ...externalEquipment.map((i) => ({
                      name: i.name,
                      qty: i.qty,
                      note: i.note,
                    })),
                  ];

                  const waShareUrl = buildEventAssignmentWhatsappUrl({
                    title: ev.title,
                    startsAt: ev.starts_at,
                    endsAt: ev.ends_at,
                    locationName: ev.location_name,
                    sharelocUrl: ev.shareloc_url,
                    clientName: ev.clients?.name ?? null,
                    notes: ev.notes,
                    teamMembers,
                    equipmentItems: equipmentLines,
                  });

                  const totalEquip =
                    inventoryEquipment.length + externalEquipment.length;

                  return (
                    <li
                      key={ev.id}
                      className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition-colors duration-150 hover:border-brand/30"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <StatusBadge tone={statusTone}>
                            {ev.status}
                          </StatusBadge>
                          <span className="rounded-full border border-border bg-bg px-2.5 py-0.5 text-xs font-medium tabular-nums text-ink-muted">
                            {teamMembers.length} kru &bull; {totalEquip} alat
                          </span>
                        </div>

                        <Link
                          href={`/admin/event/${ev.id}`}
                          className="mt-3 block text-base font-bold text-ink transition-colors hover:text-brand"
                        >
                          {ev.title}
                        </Link>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {ev.location_name}
                          {ev.clients?.name ? ` • ${ev.clients.name}` : ""}
                        </p>
                        <p className="mt-1 text-xs tabular-nums text-ink-muted">
                          {formatWibTimeRange(ev.starts_at, ev.ends_at)}
                        </p>

                        <div className="mt-3.5 space-y-2 rounded-xl border border-border bg-bg/60 p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                            Karyawan Bertugas
                          </p>
                          {teamMembers.length === 0 ? (
                            <p className="text-xs text-ink-muted">
                              Belum ada kru dipilih
                            </p>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {teamMembers.map((member) =>
                                member.is_pic ? (
                                  <span
                                    key={member.id}
                                    className="inline-flex items-center gap-1 rounded-full bg-success-bg px-2.5 py-0.5 text-xs font-semibold text-success-ink"
                                  >
                                    <span>{member.full_name}</span>
                                    <span className="text-[10px] opacity-85">
                                      (PIC)
                                    </span>
                                  </span>
                                ) : (
                                  <span
                                    key={member.id}
                                    className="inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-ink"
                                  >
                                    {member.full_name}
                                  </span>
                                )
                              )}
                            </div>
                          )}

                          {totalEquip > 0 && (() => {
                            const readyCnt =
                              inventoryEquipment.filter((i) => i.ready || i.returned).length +
                              externalEquipment.filter((i) => i.ready || i.returned).length;
                            const returnedCnt =
                              inventoryEquipment.filter((i) => i.returned).length +
                              externalEquipment.filter((i) => i.returned).length;
                            const pendingReturn = ev.status === "selesai" && returnedCnt < totalEquip;
                            return (
                              <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-border pt-2">
                                <p className="text-[11px] font-semibold text-ink-muted">
                                  Alat Dibawa:{" "}
                                  <span className="tabular-nums text-ink">
                                    {totalEquip} item
                                  </span>
                                </p>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                                    pendingReturn
                                      ? "bg-danger-bg text-danger-ink"
                                      : returnedCnt === totalEquip
                                        ? "bg-success-bg text-success-ink"
                                        : "bg-warning-bg text-warning-ink"
                                  }`}
                                >
                                  {returnedCnt === totalEquip
                                    ? `Kembali ${returnedCnt}/${totalEquip}`
                                    : pendingReturn
                                      ? `Belum kembali ${totalEquip - returnedCnt}`
                                      : `Siap ${readyCnt}/${totalEquip}`}
                                </span>
                              </div>
                            );
                          })()}
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
                        <a
                          href={waShareUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Kirim penugasan event ${ev.title} ke WhatsApp`}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-success-ink/30 bg-success-bg px-3 text-xs font-semibold text-success-ink transition-colors duration-150 hover:bg-success-ink hover:text-white"
                        >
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
                            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                          </svg>
                          <span>Kirim WA</span>
                        </a>

                        <div className="flex items-center gap-2">
                          <AssignmentDetailModal
                            detail={{
                              event: {
                                id: ev.id,
                                title: ev.title,
                                locationName: ev.location_name,
                                sharelocUrl: ev.shareloc_url,
                                startsAt: ev.starts_at,
                                endsAt: ev.ends_at,
                                notes: ev.notes,
                                status: ev.status,
                                clientName: ev.clients?.name ?? null,
                                clientContact: ev.clients?.contact ?? null,
                              },
                              teamMembers,
                              inventoryEquipment,
                              externalEquipment,
                              availableInventory,
                            }}
                          />

                          <ConfirmActionButton
                            action={removeAllEventAssignmentsAction}
                            hiddenFields={{ event_id: ev.id }}
                            title="Hapus Penugasan Event?"
                            description={`Tim karyawan dan daftar alat pada event "${ev.title}" akan dikosongkan. Untuk mengubah sebagian saja, klik tombol lihat detail (ikon mata).`}
                            confirmLabel="Ya, Kosongkan"
                            tone="danger"
                            triggerAriaLabel={`Kosongkan penugasan event ${ev.title}`}
                            triggerTitle="Hapus Penugasan Event"
                            triggerClassName="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-danger-ink/25 bg-surface text-danger-ink transition-colors duration-150 hover:bg-danger-bg/60"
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
                        </div>
                      </div>
                    </li>
                  );
                }
              )}
            </ul>
            <Pagination
              totalItems={totalItems}
              currentPage={currentPage}
              pageSize={15}
              basePath="/admin/penugasan"
              extraParams={{
                q: resolvedParams.q,
                status: resolvedParams.status,
                view: "card",
              }}
            />
          </>
        ) : (
          <>
            <div className="hidden grid-cols-[1.15fr_1.05fr_1.6fr_136px] gap-4 border-b border-border bg-surface-muted/80 px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted lg:grid">
              <span>Event &amp; Lokasi</span>
              <span>Jadwal (WIB)</span>
              <span>Tim &amp; Alat Dibawa</span>
              <span className="text-right">Aksi</span>
            </div>
            <ul className="divide-y divide-border">
              {pagedItems.map(
                ({
                  event: ev,
                  teamMembers,
                  inventoryEquipment,
                  externalEquipment,
                }) => {
                  const statusTone =
                    ev.status === "selesai" || ev.status === "berlangsung"
                      ? "success"
                      : ev.status === "dibatalkan"
                        ? "danger"
                        : "warning";

                  const equipmentLines: WhatsappEquipmentLine[] = [
                    ...inventoryEquipment.map((i) => ({
                      name: i.name,
                      qty: i.qty,
                      note: null,
                    })),
                    ...externalEquipment.map((i) => ({
                      name: i.name,
                      qty: i.qty,
                      note: i.note,
                    })),
                  ];

                  const waShareUrl = buildEventAssignmentWhatsappUrl({
                    title: ev.title,
                    startsAt: ev.starts_at,
                    endsAt: ev.ends_at,
                    locationName: ev.location_name,
                    sharelocUrl: ev.shareloc_url,
                    clientName: ev.clients?.name ?? null,
                    notes: ev.notes,
                    teamMembers,
                    equipmentItems: equipmentLines,
                  });

                  const totalEquip =
                    inventoryEquipment.length + externalEquipment.length;

                  return (
                    <li
                      key={ev.id}
                      className="grid grid-cols-1 gap-3 px-5 py-4 transition-colors duration-150 hover:bg-surface-muted/40 lg:grid-cols-[1.15fr_1.05fr_1.6fr_136px] lg:items-center lg:gap-4"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/admin/event/${ev.id}`}
                            className="text-sm font-semibold text-ink transition-colors hover:text-brand"
                          >
                            {ev.title}
                          </Link>
                          <StatusBadge tone={statusTone}>
                            {ev.status}
                          </StatusBadge>
                        </div>
                        <p className="text-xs text-ink-muted">
                          {ev.location_name}
                          {ev.clients?.name ? ` • ${ev.clients.name}` : ""}
                        </p>
                      </div>

                      <p className="text-xs tabular-nums text-ink-muted">
                        {formatWibTimeRange(ev.starts_at, ev.ends_at)}
                      </p>

                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {teamMembers.map((member) =>
                            member.is_pic ? (
                              <span
                                key={member.id}
                                className="inline-flex items-center gap-1 rounded-full bg-success-bg px-2.5 py-0.5 text-xs font-semibold text-success-ink"
                              >
                                <span>{member.full_name}</span>
                                <span className="text-[10px] opacity-85">
                                  (PIC)
                                </span>
                              </span>
                            ) : (
                              <span
                                key={member.id}
                                className="inline-flex items-center rounded-full border border-border bg-bg/70 px-2.5 py-0.5 text-xs font-medium text-ink"
                              >
                                {member.full_name}
                              </span>
                            )
                          )}
                        </div>

                        {totalEquip > 0 && (() => {
                          const readyCnt =
                            inventoryEquipment.filter((i) => i.ready || i.returned).length +
                            externalEquipment.filter((i) => i.ready || i.returned).length;
                          const returnedCnt =
                            inventoryEquipment.filter((i) => i.returned).length +
                            externalEquipment.filter((i) => i.returned).length;
                          const pendingReturn = ev.status === "selesai" && returnedCnt < totalEquip;
                          return (
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted">
                              <span className="font-semibold text-ink">
                                Alat:
                              </span>
                              <span className="tabular-nums">
                                {totalEquip} item
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 font-semibold tabular-nums ${
                                  pendingReturn
                                    ? "bg-danger-bg text-danger-ink"
                                    : returnedCnt === totalEquip
                                      ? "bg-success-bg text-success-ink"
                                      : "bg-warning-bg text-warning-ink"
                                }`}
                              >
                                {returnedCnt === totalEquip
                                  ? `Kembali ${returnedCnt}/${totalEquip}`
                                  : pendingReturn
                                    ? `Belum kembali ${totalEquip - returnedCnt}`
                                    : `Siap ${readyCnt}/${totalEquip}`}
                              </span>
                            </div>
                          );
                        })()}
                      </div>

                      <div className="flex items-center gap-2 lg:justify-end">
                        <a
                          href={waShareUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Kirim penugasan event ${ev.title} ke WhatsApp`}
                          title="Kirim ke Grup WhatsApp"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-success-ink/30 bg-success-bg text-success-ink transition-colors duration-150 hover:bg-success-ink hover:text-white"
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
                            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                          </svg>
                        </a>

                        <AssignmentDetailModal
                          detail={{
                            event: {
                              id: ev.id,
                              title: ev.title,
                              locationName: ev.location_name,
                              sharelocUrl: ev.shareloc_url,
                              startsAt: ev.starts_at,
                              endsAt: ev.ends_at,
                              notes: ev.notes,
                              status: ev.status,
                              clientName: ev.clients?.name ?? null,
                              clientContact: ev.clients?.contact ?? null,
                            },
                            teamMembers,
                            inventoryEquipment,
                            externalEquipment,
                            availableInventory,
                          }}
                        />

                        <ConfirmActionButton
                          action={removeAllEventAssignmentsAction}
                          hiddenFields={{ event_id: ev.id }}
                          title="Hapus Penugasan Event?"
                          description={`Tim karyawan dan daftar alat pada event "${ev.title}" akan dikosongkan. Untuk mengubah sebagian saja, klik tombol lihat detail (ikon mata).`}
                          confirmLabel="Ya, Kosongkan"
                          tone="danger"
                          triggerAriaLabel={`Kosongkan penugasan event ${ev.title}`}
                          triggerTitle="Hapus Penugasan Event"
                          triggerClassName="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-danger-ink/25 bg-surface text-danger-ink transition-colors duration-150 hover:bg-danger-bg/60"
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
                      </div>
                    </li>
                  );
                }
              )}
            </ul>
            <Pagination
              totalItems={totalItems}
              currentPage={currentPage}
              pageSize={15}
              basePath="/admin/penugasan"
              extraParams={{
                q: resolvedParams.q,
                status: resolvedParams.status,
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}
