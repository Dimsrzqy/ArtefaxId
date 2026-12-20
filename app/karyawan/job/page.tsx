import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentSession } from "@/lib/supabase/auth";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { AdminPageHero } from "@/components/admin/page-hero";
import { KaryawanBorrowModal } from "@/components/karyawan/loan-forms";
import { formatWibTimeRange, getEffectiveEventStatus } from "@/lib/schedule";
import { fetchExternalItemsByEventIds } from "@/lib/supabase/external-items-db";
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
  items: { name: string } | null;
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
  const picMap = new Map<string, string>();
  const teamNamesByEvent = new Map<string, string[]>();
  let profileMap = new Map<string, string>();

  if (assignedEventIds.length > 0) {
    const [loansRes, allAssignmentsRes, profilesRes, extMap] =
      await Promise.all([
        reader
          .from("loans")
          .select("id, item_id, event_id, employee_id, qty, items (name)")
          .in("event_id", assignedEventIds)
          .is("returned_at", null)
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
        fetchExternalItemsByEventIds(
          reader,
          assignedEvents.map((r) => ({
            id: r.events!.id,
            notes: r.events!.notes,
          }))
        ),
      ]);

    eventLoansAll = loansRes.data ?? [];
    externalByEvent = extMap;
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

  const activeJobsCount = assignedEvents.filter((row) => {
    const st = getEffectiveEventStatus(row.events!);
    return st === "terjadwal" || st === "berlangsung";
  }).length;

  const picJobsCount = assignedEvents.filter(
    (row) => row.duty && row.duty.toUpperCase().includes("PIC")
  ).length;

  return (
    <div className="space-y-6">
      <AdminPageHero
        section="Operasional"
        title="Job Saya"
        description="Daftar event yang ditugaskan kepada kamu beserta jadwal WIB, lokasi sharelok, rekan tim, dan daftar alat."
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
            value: assignedEvents.length,
            hint: "Seluruh penugasan kamu",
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

      {assignedEvents.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
          <StatePanel
            variant="empty"
            title="Belum ada penugasan event"
            description="Jika admin menugaskan kamu ke sebuah event, jadwal, rekan tim, dan link lokasi akan tampil di sini."
          />
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {assignedEvents.map((row) => {
            const ev = row.events!;
            const effectiveStatus = getEffectiveEventStatus(ev);
            const isPic = Boolean(
              row.duty && row.duty.toUpperCase().includes("PIC")
            );
            const picName = picMap.get(ev.id);
            const teamNames = teamNamesByEvent.get(ev.id) ?? [];
            const eventLoans = eventLoansAll.filter(
              (l) => l.event_id === ev.id
            );
            const eventExternals = externalByEvent.get(ev.id) ?? [];

            return (
              <li
                key={row.id}
                className="flex flex-col justify-between space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] transition-colors duration-150 hover:border-brand/30"
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <h2 className="text-base font-bold text-ink">
                        {ev.title}
                      </h2>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isPic ? (
                          <StatusBadge tone="success">
                            Kamu PIC Barang Event Ini
                          </StatusBadge>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-border bg-bg px-2.5 py-0.5 text-xs font-medium text-ink">
                            Peran: {row.duty || "Kru"}
                          </span>
                        )}
                      </div>
                    </div>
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

                  <dl className="space-y-1.5 rounded-xl border border-border bg-bg/50 p-3.5 text-xs text-ink-muted">
                    <div>
                      <dt className="inline font-semibold text-ink">
                        Waktu:{" "}
                      </dt>
                      <dd className="inline tabular-nums">
                        {formatWibTimeRange(ev.starts_at, ev.ends_at)}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-ink">
                        Tempat:{" "}
                      </dt>
                      <dd className="inline">{ev.location_name}</dd>
                    </div>
                    {picName && !isPic && (
                      <div>
                        <dt className="inline font-semibold text-ink">
                          PIC Barang:{" "}
                        </dt>
                        <dd className="inline">{picName}</dd>
                      </div>
                    )}
                    {teamNames.length > 0 && (
                      <div>
                        <dt className="inline font-semibold text-ink">
                          Tim ({teamNames.length} orang):{" "}
                        </dt>
                        <dd className="inline">{teamNames.join(", ")}</dd>
                      </div>
                    )}
                  </dl>

                  <div className="rounded-xl border border-border bg-bg/40 px-3.5 py-3 text-xs">
                    <p className="font-semibold text-ink">
                      Alat yang dibawa untuk event ini:
                    </p>
                    {eventLoans.length === 0 && eventExternals.length === 0 ? (
                      <p className="mt-1 text-ink-muted">
                        Belum ada alat yang dicatat untuk event ini.
                      </p>
                    ) : (
                      <ul className="mt-1.5 space-y-1 text-ink-muted">
                        {eventLoans.map((l) => (
                          <li
                            key={l.id}
                            className="flex items-center justify-between gap-2"
                          >
                            <span>
                              &bull; {l.items?.name ?? "Barang"}{" "}
                              <strong className="font-semibold tabular-nums text-ink">
                                (&times;{l.qty})
                              </strong>
                            </span>
                            <span className="text-[11px]">
                              PIC: {profileMap.get(l.employee_id) ?? "Tim"}
                            </span>
                          </li>
                        ))}
                        {eventExternals.map((ext) => (
                          <li
                            key={ext.id}
                            className="flex items-center justify-between gap-2"
                          >
                            <span>
                              &bull; {ext.name}{" "}
                              <strong className="font-semibold tabular-nums text-ink">
                                (&times;{ext.qty})
                              </strong>
                            </span>
                            {ext.note && (
                              <span className="text-[11px] font-medium text-ink">
                                {ext.note}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {(ev.shareloc_url ||
                  (isPic &&
                    effectiveStatus !== "dibatalkan" &&
                    effectiveStatus !== "selesai")) && (
                  <div
                    className={`grid grid-cols-1 gap-2 border-t border-border pt-3 ${
                      ev.shareloc_url &&
                      isPic &&
                      effectiveStatus !== "dibatalkan" &&
                      effectiveStatus !== "selesai"
                        ? "sm:grid-cols-2"
                        : ""
                    }`}
                  >
                    {ev.shareloc_url && (
                      <a
                        href={ev.shareloc_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-11 w-full items-center justify-center rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
                      >
                        Buka Lokasi di Peta
                      </a>
                    )}
                    {isPic &&
                      effectiveStatus !== "dibatalkan" &&
                      effectiveStatus !== "selesai" && (
                        <KaryawanBorrowModal
                          items={availableItems}
                          fixedEventId={ev.id}
                          fixedEventTitle={ev.title}
                          buttonLabel="Catat Barang Dibawa"
                          compact
                        />
                      )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
