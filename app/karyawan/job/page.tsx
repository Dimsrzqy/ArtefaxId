import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentSession } from "@/lib/supabase/auth";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { KaryawanBorrowModal } from "@/components/karyawan/loan-forms";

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

  const [assignmentsRes, itemsRes] = await Promise.all([
    supabase
      .from("event_assignments")
      .select(
        "id, duty, events (id, title, location_name, shareloc_url, starts_at, ends_at, status)"
      )
      .eq("employee_id", user.id)
      .returns<AssignmentEventRow[]>(),
    supabase
      .from("items")
      .select("id, code, name, total_qty, condition")
      .eq("condition", "baik")
      .order("name", { ascending: true })
      .returns<ItemRow[]>(),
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

  const assignedEventIds = assignedEvents.map((r) => r.events!.id);
  const reader = createAdminClient() ?? supabase;

  let eventLoansAll: EventLoanRow[] = [];
  let picMap = new Map<string, string>();
  let profileMap = new Map<string, string>();

  if (assignedEventIds.length > 0) {
    const [loansRes, allAssignmentsRes, profilesRes] = await Promise.all([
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
    ]);

    eventLoansAll = loansRes.data ?? [];
    profileMap = new Map(
      (profilesRes.data ?? []).map((p) => [p.id, p.full_name])
    );
    picMap = new Map(
      (allAssignmentsRes.data ?? [])
        .filter((a) => a.duty && a.duty.toUpperCase().includes("PIC"))
        .map((a) => [a.event_id, profileMap.get(a.employee_id) ?? "PIC"])
    );
  }

  const availableItems = (itemsRes.data ?? []).map((item) => ({
    id: item.id,
    code: item.code,
    name: item.name,
    available: item.total_qty,
  }));

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-xl font-bold tracking-tight text-ink">Job Saya</h1>
        <p className="text-sm text-ink-muted">
          Daftar event yang ditugaskan kepada kamu, urut dari jadwal terdekat.
        </p>
      </header>

      {assignedEvents.length === 0 ? (
        <StatePanel
          variant="empty"
          title="Belum ada penugasan event"
          description="Jika admin menugaskan kamu ke sebuah event, jadwal dan link lokasi akan tampil di sini serta dikirim ke WhatsApp kamu."
        />
      ) : (
        <ul className="space-y-4">
          {assignedEvents.map((row) => {
            const ev = row.events!;
            const isPic = Boolean(
              row.duty && row.duty.toUpperCase().includes("PIC")
            );
            const picName = picMap.get(ev.id);
            const eventLoans = eventLoansAll.filter(
              (l) => l.event_id === ev.id
            );

            return (
              <li
                key={row.id}
                className="space-y-3.5 rounded-2xl border border-border bg-surface p-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-ink">
                      {ev.title}
                    </h2>
                    {isPic && (
                      <StatusBadge tone="success">
                        Kamu PIC Barang Event Ini
                      </StatusBadge>
                    )}
                  </div>
                  <StatusBadge
                    tone={
                      ev.status === "dibatalkan"
                        ? "danger"
                        : ev.status === "selesai"
                          ? "success"
                          : "warning"
                    }
                  >
                    {ev.status}
                  </StatusBadge>
                </div>

                <dl className="space-y-1 text-sm text-ink-muted">
                  <div>
                    <dt className="inline font-medium text-ink">Waktu: </dt>
                    <dd className="inline tabular-nums">
                      {new Date(ev.starts_at).toLocaleString("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Jakarta",
                      })}{" "}
                      WIB
                    </dd>
                  </div>
                  <div>
                    <dt className="inline font-medium text-ink">Tempat: </dt>
                    <dd className="inline">{ev.location_name}</dd>
                  </div>
                  {row.duty && (
                    <div>
                      <dt className="inline font-medium text-ink">Tugas: </dt>
                      <dd className="inline">{row.duty}</dd>
                    </div>
                  )}
                  {picName && !isPic && (
                    <div>
                      <dt className="inline font-medium text-ink">
                        PIC Barang:{" "}
                      </dt>
                      <dd className="inline">{picName}</dd>
                    </div>
                  )}
                </dl>

                <div className="rounded-xl border border-border bg-bg/60 px-3.5 py-2.5 text-xs">
                  <p className="font-semibold text-ink">
                    Barang yang dibawa untuk event ini:
                  </p>
                  {eventLoans.length === 0 ? (
                    <p className="mt-1 text-ink-muted">
                      Belum ada barang yang dicatat untuk event ini.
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
                    </ul>
                  )}
                </div>

                <div
                  className={`grid grid-cols-1 gap-2 ${
                    ev.shareloc_url && isPic ? "sm:grid-cols-2" : ""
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
                  {isPic && (
                    <KaryawanBorrowModal
                      items={availableItems}
                      fixedEventId={ev.id}
                      fixedEventTitle={ev.title}
                      buttonLabel="Catat Barang Dibawa"
                      compact
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
