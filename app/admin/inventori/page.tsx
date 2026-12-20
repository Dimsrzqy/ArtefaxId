import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteItemAction } from "@/app/actions/items";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { Pagination, paginateList } from "@/components/ui/pagination";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import { AdminPageHero } from "@/components/admin/page-hero";
import {
  TableToolbar,
  type TableViewMode,
} from "@/components/admin/table-toolbar";
import { AddItemModal, EditItemModal } from "@/components/admin/item-modals";

interface ItemRow {
  id: string;
  code: string;
  name: string;
  category: string;
  total_qty: number;
  condition: "baik" | "rusak";
}

interface ActiveLoanQty {
  item_id: string;
  qty: number;
}

export default async function AdminInventoriPage({
  searchParams,
}: {
  searchParams?: Promise<{
    page?: string;
    q?: string;
    condition?: string;
    view?: string;
  }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const query = resolvedParams.q?.trim().toLowerCase() ?? "";
  const conditionFilter = resolvedParams.condition ?? "all";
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

  const [itemsRes, loansRes, categoriesRes] = await Promise.all([
    supabase
      .from("items")
      .select("id, code, name, category, total_qty, condition")
      .order("name", { ascending: true })
      .returns<ItemRow[]>(),
    supabase
      .from("loans")
      .select("item_id, qty")
      .is("returned_at", null)
      .returns<ActiveLoanQty[]>(),
    supabase
      .from("item_categories")
      .select("name")
      .order("name", { ascending: true })
      .returns<{ name: string }[]>(),
  ]);

  if (itemsRes.error) {
    return (
      <StatePanel
        variant="error"
        title="Gagal memuat inventori"
        description={itemsRes.error.message}
      />
    );
  }

  const outByItem = new Map<string, number>();
  let totalOutUnits = 0;
  for (const loan of loansRes.data ?? []) {
    outByItem.set(loan.item_id, (outByItem.get(loan.item_id) ?? 0) + loan.qty);
    totalOutUnits += loan.qty;
  }

  const allItems = itemsRes.data ?? [];
  const allItemCodes = allItems.map((i) => i.code);
  const categoryNames = (categoriesRes.data ?? []).map((c) => c.name);
  const totalUnits = allItems.reduce((sum, item) => sum + item.total_qty, 0);
  const goodCount = allItems.filter((i) => i.condition === "baik").length;
  const damagedCount = allItems.filter((i) => i.condition === "rusak").length;

  const filtered = allItems.filter((item) => {
    const matchCond =
      conditionFilter === "all" || item.condition === conditionFilter;
    const matchQuery =
      !query ||
      item.name.toLowerCase().includes(query) ||
      item.code.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query);
    return matchCond && matchQuery;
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
        title="Inventori Barang"
        description="Pantau peralatan gudang, jumlah stok tersedia, barang yang sedang dibawa, dan kondisi alat."
        icon={
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
            <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
          </svg>
        }
        rightSlot={
          <AddItemModal
            categories={categoryNames}
            existingCodes={allItemCodes}
          />
        }
        stats={[
          { label: "Jenis Barang", value: allItems.length, hint: "Total katalog inventori", tone: "brand" },
          { label: "Total Unit", value: totalUnits, hint: "Stok keseluruhan", tone: "accent" },
          { label: "Sedang Dibawa", value: totalOutUnits, hint: "Unit di luar gudang", tone: "warning" },
          { label: "Kondisi Rusak", value: damagedCount, hint: "Perlu perbaikan", tone: "danger" },
        ]}
      />

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <TableToolbar
          basePath="/admin/inventori"
          searchPlaceholder="Cari kode, nama barang, atau kategori..."
          currentQuery={resolvedParams.q ?? ""}
          currentFilter={conditionFilter}
          filterParamName="condition"
          enableViewToggle
          currentView={viewMode}
          filters={[
            { value: "all", label: "Semua", count: allItems.length },
            { value: "baik", label: "Baik", count: goodCount },
            { value: "rusak", label: "Rusak", count: damagedCount },
          ]}
        />

        {filtered.length === 0 ? (
          <div className="p-6">
            <StatePanel
              variant="empty"
              title={
                allItems.length === 0
                  ? "Belum ada barang inventori"
                  : "Tidak ada barang yang sesuai filter"
              }
              description={
                allItems.length === 0
                  ? "Data barang gudang yang ditambahkan akan tampil di sini beserta stok tersedia."
                  : "Coba ubah filter kondisi atau kata kunci pencarian Anda."
              }
            />
          </div>
        ) : viewMode === "card" ? (
          <>
            <ul className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-4">
              {pagedItems.map((item) => {
                const outQty = outByItem.get(item.id) ?? 0;
                const available =
                  item.condition === "rusak"
                    ? 0
                    : Math.max(item.total_qty - outQty, 0);

                return (
                  <li
                    key={item.id}
                    className="flex min-h-[184px] flex-col justify-between rounded-2xl border border-border bg-surface p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition-[border-color,box-shadow] duration-150 hover:border-brand/35 hover:shadow-[0_8px_24px_rgba(15,23,42,0.06)]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <span className="inline-flex rounded-lg bg-brand/8 px-2.5 py-1 text-xs font-semibold tabular-nums text-brand">
                          {item.code}
                        </span>
                        <StatusBadge
                          tone={item.condition === "baik" ? "success" : "danger"}
                        >
                          {item.condition === "baik" ? "Baik" : "Rusak"}
                        </StatusBadge>
                      </div>

                      <h3 className="mt-3 truncate text-lg font-bold leading-6 text-ink" title={item.name}>
                        {item.name}
                      </h3>
                      <p className="mt-0.5 truncate text-sm text-ink-muted" title={item.category}>
                        {item.category}
                      </p>

                      <dl className="mt-3 grid grid-cols-3 text-center">
                        <div>
                          <dd className="text-base font-bold tabular-nums text-ink">
                            {item.total_qty}
                          </dd>
                          <dt className="mt-0.5 text-[11px] font-medium text-ink-muted">
                            Total
                          </dt>
                        </div>
                        <div>
                          <dd className="text-base font-bold tabular-nums text-warning-ink">
                            {outQty}
                          </dd>
                          <dt className="mt-0.5 text-[11px] font-medium text-ink-muted">
                            Dibawa
                          </dt>
                        </div>
                        <div>
                          <dd
                            className={`text-base font-bold tabular-nums ${
                              available > 0
                                ? "text-success-ink"
                                : "text-danger-ink"
                            }`}
                          >
                            {available}
                          </dd>
                          <dt className="mt-0.5 text-[11px] font-medium text-ink-muted">
                            Tersedia
                          </dt>
                        </div>
                      </dl>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3">
                      <span className="min-w-0 text-xs font-medium leading-4 text-ink-muted">
                        {item.condition === "rusak"
                          ? "Perlu perbaikan"
                          : available > 0
                            ? "Siap dipinjam"
                            : "Tidak ada stok tersedia"}
                      </span>
                      <div className="flex items-center gap-2">
                        <EditItemModal
                          item={item}
                          categories={categoryNames}
                          existingCodes={allItemCodes}
                        />
                        <ConfirmActionButton
                          action={deleteItemAction}
                          hiddenFields={{ item_id: item.id }}
                          title="Hapus Barang?"
                          description={`Barang "${item.name}" (${item.code}) akan dihapus dari inventori.`}
                          confirmLabel="Ya, Hapus"
                          tone="danger"
                          triggerAriaLabel={`Hapus barang ${item.name}`}
                          triggerTitle="Hapus"
                          triggerClassName="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-danger-ink/25 bg-surface text-danger-ink transition-colors duration-150 hover:bg-danger-bg/60 sm:h-9 sm:w-9"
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
              basePath="/admin/inventori"
              extraParams={{
                q: resolvedParams.q,
                condition: resolvedParams.condition,
                view: viewMode === "card" ? "card" : undefined,
              }}
            />
          </>
        ) : (
          <>
            <div className="hidden grid-cols-[110px_1.4fr_1fr_80px_80px_100px_100px] gap-4 border-b border-border bg-surface-muted/80 px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted md:grid">
              <span>Kode</span>
              <span>Nama Barang</span>
              <span>Kategori</span>
              <span>Total</span>
              <span>Tersedia</span>
              <span>Kondisi</span>
              <span className="text-right">Aksi</span>
            </div>
            <ul className="divide-y divide-border">
              {pagedItems.map((item) => {
                const outQty = outByItem.get(item.id) ?? 0;
                const available =
                  item.condition === "rusak"
                    ? 0
                    : Math.max(item.total_qty - outQty, 0);

                return (
                  <li
                    key={item.id}
                    className="grid grid-cols-1 gap-2 px-5 py-4 transition-colors duration-150 hover:bg-surface-muted/40 md:grid-cols-[110px_1.4fr_1fr_80px_80px_100px_100px] md:items-center md:gap-4"
                  >
                    <span className="inline-flex w-fit rounded-md border border-border bg-bg px-2 py-0.5 text-xs font-semibold tabular-nums text-ink-muted">
                      {item.code}
                    </span>
                    <p className="text-sm font-semibold text-ink">{item.name}</p>
                    <p className="text-xs text-ink-muted">{item.category}</p>
                    <p className="text-sm tabular-nums text-ink">
                      {item.total_qty}
                    </p>
                    <p className="text-sm font-semibold tabular-nums text-ink">
                      {available}
                    </p>
                    <div>
                      <StatusBadge
                        tone={item.condition === "baik" ? "success" : "danger"}
                      >
                        {item.condition === "baik" ? "Baik" : "Rusak"}
                      </StatusBadge>
                    </div>
                    <div className="flex items-center gap-2 md:justify-end">
                      <EditItemModal
                        item={item}
                        categories={categoryNames}
                        existingCodes={allItemCodes}
                      />
                      <ConfirmActionButton
                        action={deleteItemAction}
                        hiddenFields={{ item_id: item.id }}
                        title="Hapus Barang?"
                        description={`Barang "${item.name}" (${item.code}) akan dihapus dari inventori.`}
                        confirmLabel="Ya, Hapus"
                        tone="danger"
                        triggerAriaLabel={`Hapus barang ${item.name}`}
                        triggerTitle="Hapus"
                        triggerClassName="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-danger-ink/25 bg-surface text-danger-ink transition-colors duration-150 hover:bg-danger-bg/60 sm:h-9 sm:w-9"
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
              basePath="/admin/inventori"
              extraParams={{
                q: resolvedParams.q,
                condition: resolvedParams.condition,
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}
