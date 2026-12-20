import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteEventAction } from "@/app/actions/events";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { Pagination, paginateList } from "@/components/ui/pagination";
import { AdminPageHero } from "@/components/admin/page-hero";
import {
  TableToolbar,
  type TableViewMode,
} from "@/components/admin/table-toolbar";
import { AddEventModal } from "@/components/admin/add-event-modal";
import { EditEventModal } from "@/components/admin/edit-event-modal";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import { formatWibTimeRange, getEffectiveEventStatus } from "@/lib/schedule";
import { syncExpiredEventsStatus } from "@/lib/supabase/events-sync";
import { splitEventNotesAndExternalItems } from "@/lib/external-items";

interface EventRow {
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

export default async function AdminEventPage({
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

  const [eventsRes, assignmentsRes] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, title, location_name, shareloc_url, starts_at, ends_at, notes, status, clients (name)"
      )
      .order("starts_at", { ascending: false })
      .returns<EventRow[]>(),
    supabase
      .from("event_assignments")
      .select("event_id")
      .returns<{ event_id: string }[]>(),
  ]);

  if (eventsRes.error) {
    return (
      <StatePanel
        variant="error"
        title="Gagal memuat daftar event"
        description={eventsRes.error.message}
      />
    );
  }

  const allEvents = (eventsRes.data ?? []).map((ev) => ({
    ...ev,
    notes: splitEventNotesAndExternalItems(ev.notes).cleanNotes,
    status: getEffectiveEventStatus(ev),
  }));
  const crewCountByEvent = new Map<string, number>();
  for (const row of assignmentsRes.data ?? []) {
    crewCountByEvent.set(
      row.event_id,
      (crewCountByEvent.get(row.event_id) ?? 0) + 1
    );
  }
  const scheduledCount = allEvents.filter((e) => e.status === "terjadwal").length;
  const ongoingCount = allEvents.filter((e) => e.status === "berlangsung").length;
  const completedCount = allEvents.filter((e) => e.status === "selesai").length;

  const filtered = allEvents.filter((ev) => {
    const matchStatus = statusFilter === "all" || ev.status === statusFilter;
    const matchQuery =
      !query ||
      ev.title.toLowerCase().includes(query) ||
      ev.location_name.toLowerCase().includes(query) ||
      (ev.clients?.name?.toLowerCase().includes(query) ?? false);
    return matchStatus && matchQuery;
  });

  const { pagedItems, currentPage, totalItems } = paginateList(
    filtered,
    resolvedParams.page,
    15
  );

  return (
    <div className="space-y-6">
      <AdminPageHero
        section="Operasional"
        title="Daftar Event"
        description="Jadwal event produksi, lokasi sharelok, klien terkait, dan status pelaksanaannya."
        icon={
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect width="18" height="18" x="3" y="4" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
        }
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/penugasan"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-surface-muted"
            >
              <span>Kelola Penugasan</span>
            </Link>
            <AddEventModal />
          </div>
        }
        stats={[
          { label: "Total Event", value: allEvents.length, hint: "Semua jadwal tercatat", tone: "brand" },
          { label: "Terjadwal", value: scheduledCount, hint: "Akan berlangsung", tone: "warning" },
          { label: "Berlangsung", value: ongoingCount, hint: "Sedang berjalan", tone: "accent" },
          { label: "Selesai", value: completedCount, hint: "Event rampung", tone: "success" },
        ]}
      />

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <TableToolbar
          basePath="/admin/event"
          searchPlaceholder="Cari judul event, lokasi, atau klien..."
          currentQuery={resolvedParams.q ?? ""}
          currentFilter={statusFilter}
          enableViewToggle
          currentView={viewMode}
          filters={[
            { value: "all", label: "Semua", count: allEvents.length },
            { value: "terjadwal", label: "Terjadwal", count: scheduledCount },
            { value: "berlangsung", label: "Berlangsung", count: ongoingCount },
            { value: "selesai", label: "Selesai", count: completedCount },
          ]}
        />

        {filtered.length === 0 ? (
          <div className="p-6">
            <StatePanel
              variant="empty"
              title={
                allEvents.length === 0
                  ? "Belum ada event terdaftar"
                  : "Tidak ada event yang sesuai filter"
              }
              description={
                allEvents.length === 0
                  ? "Event yang dibuat akan tampil di sini beserta jadwal WIB, lokasi, dan statusnya."
                  : "Coba ubah filter status atau kata kunci pencarian Anda."
              }
            />
          </div>
        ) : viewMode === "card" ? (
          <>
            <ul className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
              {pagedItems.map((ev) => {
                const tone =
                  ev.status === "selesai" || ev.status === "berlangsung"
                    ? "success"
                    : ev.status === "dibatalkan"
                      ? "danger"
                      : "warning";
                const crewCount = crewCountByEvent.get(ev.id) ?? 0;

                return (
                  <li
                    key={ev.id}
                    className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition-colors duration-150 hover:border-brand/30"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge tone={tone}>{ev.status}</StatusBadge>
                        <span className="rounded-full border border-border bg-bg px-2.5 py-0.5 text-xs font-medium tabular-nums text-ink-muted">
                          {crewCount} kru
                        </span>
                      </div>

                      <Link
                        href={`/admin/event/${ev.id}`}
                        className="mt-3 block text-base font-bold text-ink transition-colors hover:text-brand"
                      >
                        {ev.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        Klien: {ev.clients?.name ?? "Tanpa klien"}
                      </p>

                      <dl className="mt-3.5 space-y-1.5 rounded-xl border border-border bg-bg/60 p-3 text-xs">
                        <div>
                          <dt className="font-semibold text-ink">
                            Waktu (WIB)
                          </dt>
                          <dd className="mt-0.5 tabular-nums text-ink-muted">
                            {formatWibTimeRange(ev.starts_at, ev.ends_at)}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-ink">Lokasi</dt>
                          <dd className="mt-0.5 flex flex-wrap items-center gap-2 text-ink-muted">
                            <span>{ev.location_name}</span>
                            {ev.shareloc_url && (
                              <a
                                href={ev.shareloc_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold text-brand hover:text-brand-hover"
                              >
                                Buka Peta &nearr;
                              </a>
                            )}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                      <Link
                        href={`/admin/event/${ev.id}`}
                        className="text-xs font-semibold text-brand hover:text-brand-hover"
                      >
                        Detail Event &rarr;
                      </Link>
                      <div className="flex items-center gap-2">
                        <EditEventModal event={ev} />
                        <ConfirmActionButton
                          action={deleteEventAction}
                          hiddenFields={{ event_id: ev.id }}
                          title="Hapus Event?"
                          description={`Event "${ev.title}" beserta penugasan dan catatan terkait akan dihapus permanen.`}
                          confirmLabel="Ya, Hapus"
                          tone="danger"
                          triggerAriaLabel={`Hapus event ${ev.title}`}
                          triggerTitle="Hapus"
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
              })}
            </ul>
            <Pagination
              totalItems={totalItems}
              currentPage={currentPage}
              pageSize={15}
              basePath="/admin/event"
              extraParams={{
                q: resolvedParams.q,
                status: resolvedParams.status,
                view: viewMode === "card" ? "card" : undefined,
              }}
            />
          </>
        ) : (
          <>
            <div className="hidden grid-cols-[1.4fr_1.1fr_1fr_110px_180px] gap-4 border-b border-border bg-surface-muted/80 px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted lg:grid">
              <span>Event &amp; Klien</span>
              <span>Waktu (WIB)</span>
              <span>Lokasi</span>
              <span>Status</span>
              <span className="text-right">Aksi</span>
            </div>
            <ul className="divide-y divide-border">
              {pagedItems.map((ev) => {
                const tone =
                  ev.status === "selesai" || ev.status === "berlangsung"
                    ? "success"
                    : ev.status === "dibatalkan"
                      ? "danger"
                      : "warning";

                return (
                  <li
                    key={ev.id}
                    className="grid grid-cols-1 gap-3 px-5 py-4 transition-colors duration-150 hover:bg-surface-muted/40 lg:grid-cols-[1.4fr_1.1fr_1fr_110px_180px] lg:items-center lg:gap-4"
                  >
                    <div>
                      <Link
                        href={`/admin/event/${ev.id}`}
                        className="text-sm font-semibold text-ink transition-colors hover:text-brand"
                      >
                        {ev.title}
                      </Link>
                      <p className="text-xs text-ink-muted">
                        {ev.clients?.name ?? "Tanpa klien"} &bull;{" "}
                        <span className="tabular-nums">
                          {crewCountByEvent.get(ev.id) ?? 0} kru
                        </span>
                      </p>
                    </div>
                    <p className="text-xs tabular-nums text-ink-muted">
                      {formatWibTimeRange(ev.starts_at, ev.ends_at)}
                    </p>
                    <div className="space-y-0.5">
                      <p className="text-xs text-ink-muted">
                        {ev.location_name}
                      </p>
                      {ev.shareloc_url && (
                        <a
                          href={ev.shareloc_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block text-[11px] font-semibold text-brand hover:text-brand-hover"
                        >
                          Buka Peta &nearr;
                        </a>
                      )}
                    </div>
                    <div>
                      <StatusBadge tone={tone}>{ev.status}</StatusBadge>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                      <EditEventModal event={ev} />
                      <ConfirmActionButton
                        action={deleteEventAction}
                        hiddenFields={{ event_id: ev.id }}
                        title="Hapus Event?"
                        description={`Event "${ev.title}" beserta penugasan dan catatan terkait akan dihapus permanen.`}
                        confirmLabel="Ya, Hapus"
                        tone="danger"
                        triggerAriaLabel={`Hapus event ${ev.title}`}
                        triggerTitle="Hapus"
                        triggerClassName="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-danger-ink/25 bg-surface text-danger-ink transition-colors duration-150 hover:bg-danger-bg/60"
                      >
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 6h18" />
                          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                        </svg>
                      </ConfirmActionButton>
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pagination
              totalItems={totalItems}
              currentPage={currentPage}
              pageSize={15}
              basePath="/admin/event"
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
