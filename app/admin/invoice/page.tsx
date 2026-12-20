import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { Pagination, paginateList } from "@/components/ui/pagination";
import { AdminPageHero } from "@/components/admin/page-hero";
import { TableToolbar } from "@/components/admin/table-toolbar";
import { PrintEventInvoiceButton } from "@/components/admin/print-event-invoice-button";
import { formatWibTimeRange } from "@/lib/schedule";

interface EventRow {
  id: string;
  title: string;
  location_name: string;
  starts_at: string;
  ends_at: string;
  client_id: string | null;
  status: "terjadwal" | "berlangsung" | "selesai" | "dibatalkan";
}

interface ClientRow {
  id: string;
  name: string;
  contact: string | null;
}

interface IncomeTrxRow {
  id: string;
  event_id: string | null;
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

function isDpText(category: string, description: string): boolean {
  const text = `${category} ${description}`.toLowerCase();
  if (text.includes("pelunasan") || text.includes("lunas")) return false;
  return (
    text.includes("dp") ||
    text.includes("uang muka") ||
    text.includes("pembayaran awal")
  );
}

function isPelunasanText(category: string, description: string): boolean {
  const text = `${category} ${description}`.toLowerCase();
  return text.includes("pelunasan") || text.includes("lunas");
}

function makeInvoiceNumber(startsAt: string, index: number): string {
  const d = new Date(startsAt);
  const ym = d.toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }).slice(0, 7).replace("-", "");
  return `INV-${ym}-${String(index + 1).padStart(3, "0")}`;
}

export default async function AdminInvoicePage({
  searchParams,
}: {
  searchParams?: Promise<{ page?: string; q?: string; status?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const query = resolvedParams.q?.trim().toLowerCase() ?? "";
  const statusFilter = resolvedParams.status ?? "all";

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

  const [eventsRes, clientsRes, incomeRes] = await Promise.all([
    supabase
      .from("events")
      .select("id, title, location_name, starts_at, ends_at, client_id, status")
      .order("starts_at", { ascending: false })
      .returns<EventRow[]>(),
    supabase
      .from("clients")
      .select("id, name, contact")
      .returns<ClientRow[]>(),
    supabase
      .from("event_transactions")
      .select("id, event_id, category, description, amount, transaction_date")
      .eq("type", "masuk")
      .order("transaction_date", { ascending: true })
      .returns<IncomeTrxRow[]>(),
  ]);

  if (eventsRes.error) {
    return (
      <StatePanel
        variant="error"
        title="Gagal memuat daftar invoice event"
        description={eventsRes.error.message}
      />
    );
  }

  const clientMap = new Map(
    (clientsRes.data ?? []).map((c) => [c.id, c])
  );
  const incomeByEvent = new Map<string, IncomeTrxRow[]>();
  for (const trx of incomeRes.data ?? []) {
    if (!trx.event_id) continue;
    const list = incomeByEvent.get(trx.event_id) ?? [];
    list.push(trx);
    incomeByEvent.set(trx.event_id, list);
  }

  const allEvents = eventsRes.data ?? [];
  const invoiceEntries = allEvents.map((ev, idx) => {
    const client = ev.client_id ? (clientMap.get(ev.client_id) ?? null) : null;
    const paymentsRaw = incomeByEvent.get(ev.id) ?? [];
    const totalPaid = paymentsRaw.reduce((sum, p) => sum + Number(p.amount), 0);

    const hasDp = paymentsRaw.some((p) => isDpText(p.category, p.description));
    const hasPelunasan = paymentsRaw.some((p) =>
      isPelunasanText(p.category, p.description)
    );

    let statusKey: "lunas" | "dp" | "belum_bayar" = "belum_bayar";
    let statusLabel: "Lunas" | "DP" | "Belum Bayar" = "Belum Bayar";
    let statusTone: "success" | "warning" | "neutral" = "neutral";

    if (hasPelunasan || (totalPaid > 0 && !hasDp)) {
      statusKey = "lunas";
      statusLabel = "Lunas";
      statusTone = "success";
    } else if (hasDp) {
      statusKey = "dp";
      statusLabel = "DP";
      statusTone = "warning";
    }

    const payments = paymentsRaw.map((p) => ({
      date: p.transaction_date,
      label: isPelunasanText(p.category, p.description)
        ? "Pelunasan"
        : isDpText(p.category, p.description)
          ? "DP"
          : p.category,
      description: p.description,
      amount: Number(p.amount),
    }));

    return {
      eventId: ev.id,
      invoiceNumber: makeInvoiceNumber(ev.starts_at, allEvents.length - 1 - idx),
      title: ev.title,
      locationName: ev.location_name,
      scheduleWib: formatWibTimeRange(ev.starts_at, ev.ends_at),
      clientName: client?.name ?? "Tanpa klien",
      clientContact: client?.contact ?? null,
      statusKey,
      statusLabel,
      statusTone,
      totalPaid,
      payments,
    };
  });

  const paidCount = invoiceEntries.filter((i) => i.statusKey === "lunas").length;
  const dpCount = invoiceEntries.filter((i) => i.statusKey === "dp").length;
  const unpaidCount = invoiceEntries.filter(
    (i) => i.statusKey === "belum_bayar"
  ).length;
  const totalCollected = invoiceEntries.reduce((sum, i) => sum + i.totalPaid, 0);

  const filtered = invoiceEntries.filter((inv) => {
    const matchStatus = statusFilter === "all" || inv.statusKey === statusFilter;
    const matchQuery =
      !query ||
      inv.invoiceNumber.toLowerCase().includes(query) ||
      inv.title.toLowerCase().includes(query) ||
      inv.clientName.toLowerCase().includes(query);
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
        section="Keuangan • Khusus Admin"
        title="Invoice & Bukti Event"
        description="Setiap event yang dibuat otomatis tersedia di sini beserta status pembayaran dan tombol cetak bukti event."
        icon={
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <path d="M14 2v6h6M8 13h8M8 17h6" />
          </svg>
        }
        stats={[
          { label: "Total Bukti Event", value: invoiceEntries.length, hint: "Otomatis dari daftar event", tone: "brand" },
          { label: "Lunas", value: paidCount, hint: "Pembayaran selesai", tone: "success" },
          { label: "DP", value: dpCount, hint: "Menunggu pelunasan", tone: "warning" },
          { label: "Total Masuk", value: formatRupiah(totalCollected), hint: "Akumulasi pembayaran", tone: "accent" },
        ]}
      />

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <TableToolbar
          basePath="/admin/invoice"
          searchPlaceholder="Cari nomor bukti, nama event, atau klien..."
          currentQuery={resolvedParams.q ?? ""}
          currentFilter={statusFilter}
          filters={[
            { value: "all", label: "Semua", count: invoiceEntries.length },
            { value: "lunas", label: "Lunas", count: paidCount },
            { value: "dp", label: "DP", count: dpCount },
            { value: "belum_bayar", label: "Belum Bayar", count: unpaidCount },
          ]}
        />

        {filtered.length === 0 ? (
          <div className="p-6">
            <StatePanel
              variant="empty"
              title={
                invoiceEntries.length === 0
                  ? "Belum ada event untuk dicetak"
                  : "Tidak ada bukti event yang sesuai filter"
              }
              description={
                invoiceEntries.length === 0
                  ? "Buat event di menu Event terlebih dahulu, maka bukti event otomatis muncul di sini dan siap dicetak."
                  : "Coba ubah filter status atau kata kunci pencarian Anda."
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[140px_1.3fr_1.1fr_140px_115px_126px] gap-4 border-b border-border bg-surface-muted/80 px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted lg:grid">
              <span>No. Bukti</span>
              <span>Event &amp; Klien</span>
              <span>Jadwal (WIB)</span>
              <span className="text-right">Total Masuk</span>
              <span>Status</span>
              <span className="text-right">Aksi</span>
            </div>
            <ul className="divide-y divide-border">
              {pagedItems.map((inv) => (
                <li
                  key={inv.eventId}
                  className="grid grid-cols-1 gap-2.5 px-5 py-4 transition-colors duration-150 hover:bg-surface-muted/40 lg:grid-cols-[140px_1.3fr_1.1fr_140px_115px_126px] lg:items-center lg:gap-4"
                >
                  <p className="text-sm font-semibold tabular-nums text-ink">
                    {inv.invoiceNumber}
                  </p>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {inv.title}
                    </p>
                    <p className="truncate text-xs text-ink-muted">
                      {inv.clientName}
                      {inv.clientContact ? ` • ${inv.clientContact}` : ""}
                    </p>
                  </div>
                  <p className="text-xs tabular-nums text-ink-muted">
                    {inv.scheduleWib}
                  </p>
                  <p className="text-sm font-semibold tabular-nums text-ink lg:text-right">
                    {formatRupiah(inv.totalPaid)}
                  </p>
                  <div>
                    <StatusBadge tone={inv.statusTone}>
                      {inv.statusLabel}
                    </StatusBadge>
                  </div>
                  <div className="flex lg:justify-end">
                    <PrintEventInvoiceButton
                      data={{
                        invoiceNumber: inv.invoiceNumber,
                        eventTitle: inv.title,
                        eventScheduleWib: inv.scheduleWib,
                        locationName: inv.locationName,
                        clientName: inv.clientName,
                        clientContact: inv.clientContact,
                        statusLabel: inv.statusLabel,
                        payments: inv.payments,
                        totalPaid: inv.totalPaid,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
            <Pagination
              totalItems={totalItems}
              currentPage={currentPage}
              pageSize={15}
              basePath="/admin/invoice"
              extraParams={{ q: resolvedParams.q, status: resolvedParams.status }}
            />
          </>
        )}
      </div>
    </div>
  );
}
