import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { Pagination, paginateList } from "@/components/ui/pagination";
import { AdminPageHero } from "@/components/admin/page-hero";
import { TableToolbar } from "@/components/admin/table-toolbar";

interface InvoiceRow {
  id: string;
  invoice_number: string;
  issued_date: string;
  due_date: string;
  total: number;
  status: "draft" | "terkirim" | "dibayar_sebagian" | "lunas" | "terlambat";
  clients: { name: string } | null;
  events: { title: string } | null;
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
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

  const { data, error } = await supabase
    .from("invoices")
    .select(
      "id, invoice_number, issued_date, due_date, total, status, clients (name), events (title)"
    )
    .order("issued_date", { ascending: false })
    .returns<InvoiceRow[]>();

  if (error) {
    return (
      <StatePanel
        variant="error"
        title="Gagal memuat daftar invoice"
        description={error.message}
      />
    );
  }

  const allInvoices = data ?? [];
  const paidCount = allInvoices.filter((i) => i.status === "lunas").length;
  const unpaidList = allInvoices.filter(
    (i) =>
      i.status === "terkirim" ||
      i.status === "dibayar_sebagian" ||
      i.status === "terlambat"
  );
  const unpaidTotal = unpaidList.reduce((sum, i) => sum + Number(i.total), 0);

  const filtered = allInvoices.filter((inv) => {
    const matchStatus = statusFilter === "all" || inv.status === statusFilter;
    const matchQuery =
      !query ||
      inv.invoice_number.toLowerCase().includes(query) ||
      (inv.clients?.name.toLowerCase().includes(query) ?? false) ||
      (inv.events?.title.toLowerCase().includes(query) ?? false);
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
        title="Invoice & Tagihan"
        description="Pantau tagihan klien, jatuh tempo, total tagihan aktif, dan status pembayaran."
        icon={
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <path d="M14 2v6h6M8 13h8M8 17h6" />
          </svg>
        }
        stats={[
          { label: "Total Invoice", value: allInvoices.length, hint: "Semua nomor tagihan", tone: "brand" },
          { label: "Belum Lunas", value: unpaidList.length, hint: "Menunggu pembayaran", tone: "warning" },
          { label: "Lunas", value: paidCount, hint: "Pembayaran selesai", tone: "success" },
          { label: "Tagihan Aktif", value: formatRupiah(unpaidTotal), hint: "Nominal belum lunas", tone: "accent" },
        ]}
      />

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <TableToolbar
          basePath="/admin/invoice"
          searchPlaceholder="Cari nomor invoice, klien, atau event..."
          currentQuery={resolvedParams.q ?? ""}
          currentFilter={statusFilter}
          filters={[
            { value: "all", label: "Semua", count: allInvoices.length },
            { value: "terkirim", label: "Terkirim", count: allInvoices.filter((i) => i.status === "terkirim").length },
            { value: "lunas", label: "Lunas", count: paidCount },
            { value: "terlambat", label: "Terlambat", count: allInvoices.filter((i) => i.status === "terlambat").length },
          ]}
        />

        {filtered.length === 0 ? (
          <div className="p-6">
            <StatePanel
              variant="empty"
              title={
                allInvoices.length === 0
                  ? "Belum ada invoice"
                  : "Tidak ada invoice yang sesuai filter"
              }
              description={
                allInvoices.length === 0
                  ? "Invoice yang diterbitkan untuk klien akan tampil di sini beserta status pembayarannya."
                  : "Coba ubah filter status atau kata kunci pencarian Anda."
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[1.1fr_1.3fr_1fr_1fr_120px] gap-4 border-b border-border bg-surface-muted/80 px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted lg:grid">
              <span>Nomor Invoice</span>
              <span>Klien &amp; Event</span>
              <span>Jatuh Tempo</span>
              <span>Total</span>
              <span>Status</span>
            </div>
            <ul className="divide-y divide-border">
              {pagedItems.map((inv) => {
                const tone =
                  inv.status === "lunas"
                    ? "success"
                    : inv.status === "terlambat"
                      ? "danger"
                      : inv.status === "draft"
                        ? "neutral"
                        : "warning";

                return (
                  <li
                    key={inv.id}
                    className="grid grid-cols-1 gap-2 px-5 py-4 transition-colors duration-150 hover:bg-surface-muted/40 lg:grid-cols-[1.1fr_1.3fr_1fr_1fr_120px] lg:items-center lg:gap-4"
                  >
                    <p className="text-sm font-semibold tabular-nums text-ink">
                      {inv.invoice_number}
                    </p>
                    <div>
                      <p className="text-sm font-medium text-ink">
                        {inv.clients?.name ?? "Tanpa klien"}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {inv.events?.title ?? "-"}
                      </p>
                    </div>
                    <p className="text-xs tabular-nums text-ink-muted">
                      {inv.due_date}
                    </p>
                    <p className="text-sm font-semibold tabular-nums text-ink">
                      {formatRupiah(Number(inv.total))}
                    </p>
                    <div>
                      <StatusBadge tone={tone}>
                        {inv.status.replace("_", " ")}
                      </StatusBadge>
                    </div>
                  </li>
                );
              })}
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
