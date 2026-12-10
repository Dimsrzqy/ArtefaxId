import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteCategoryAction } from "@/app/actions/categories";
import { StatePanel } from "@/components/ui/state-panel";
import { Pagination, paginateList } from "@/components/ui/pagination";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import { AdminPageHero } from "@/components/admin/page-hero";
import { TableToolbar } from "@/components/admin/table-toolbar";
import {
  AddCategoryModal,
  EditCategoryModal,
} from "@/components/admin/category-modals";

interface CategoryRow {
  id: string;
  name: string;
  created_at: string;
}

export default async function AdminKategoriPage({
  searchParams,
}: {
  searchParams?: Promise<{ page?: string; q?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const query = resolvedParams.q?.trim().toLowerCase() ?? "";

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

  const [catRes, itemsRes] = await Promise.all([
    supabase
      .from("item_categories")
      .select("id, name, created_at")
      .order("name", { ascending: true })
      .returns<CategoryRow[]>(),
    supabase
      .from("items")
      .select("category")
      .returns<{ category: string }[]>(),
  ]);

  if (catRes.error) {
    return (
      <StatePanel
        variant="error"
        title="Tabel kategori belum dibuat di Supabase"
        description={`Jalankan perintah SQL tabel item_categories dari supabase/schema.sql di Supabase SQL Editor. (${catRes.error.message})`}
      />
    );
  }

  const countByCat = new Map<string, number>();
  for (const item of itemsRes.data ?? []) {
    countByCat.set(item.category, (countByCat.get(item.category) ?? 0) + 1);
  }

  const allCategories = catRes.data ?? [];
  const filtered = allCategories.filter(
    (c) => !query || c.name.toLowerCase().includes(query)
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
        title="Kategori Barang"
        description="Kelola daftar kategori inventori yang digunakan pada form Tambah & Edit Barang."
        icon={
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
            <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
          </svg>
        }
        rightSlot={<AddCategoryModal />}
        stats={[
          { label: "Total Kategori", value: allCategories.length, hint: "Pilihan di form inventori", tone: "brand" },
          { label: "Total Jenis Barang", value: (itemsRes.data ?? []).length, hint: "Tercatat di inventori", tone: "accent" },
          { label: "Kategori Terpakai", value: countByCat.size, hint: "Memiliki barang aktif", tone: "success" },
        ]}
      />

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <TableToolbar
          basePath="/admin/kategori"
          searchPlaceholder="Cari nama kategori..."
          currentQuery={resolvedParams.q ?? ""}
        />

        {filtered.length === 0 ? (
          <div className="p-6">
            <StatePanel
              variant="empty"
              title={
                allCategories.length === 0
                  ? "Belum ada kategori barang"
                  : "Kategori tidak ditemukan"
              }
              description={
                allCategories.length === 0
                  ? "Tekan Tambah Kategori di atas untuk membuat kategori baru."
                  : "Coba ubah kata kunci pencarian Anda."
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[1.5fr_140px_110px] gap-4 border-b border-border bg-surface-muted/80 px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted sm:grid">
              <span>Nama Kategori</span>
              <span>Jumlah Barang</span>
              <span className="text-right">Aksi</span>
            </div>
            <ul className="divide-y divide-border">
              {pagedItems.map((cat) => {
                const count = countByCat.get(cat.name) ?? 0;
                return (
                  <li
                    key={cat.id}
                    className="grid grid-cols-1 gap-3 px-5 py-4 transition-colors duration-150 hover:bg-surface-muted/40 sm:grid-cols-[1.5fr_140px_110px] sm:items-center sm:gap-4"
                  >
                    <p className="text-sm font-semibold text-ink">{cat.name}</p>
                    <p className="text-xs font-medium tabular-nums text-ink-muted">
                      {count} jenis barang
                    </p>
                    <div className="flex items-center gap-2 sm:justify-end">
                      <EditCategoryModal category={cat} />
                      <ConfirmActionButton
                        action={deleteCategoryAction}
                        hiddenFields={{ category_id: cat.id }}
                        title="Hapus Kategori?"
                        description={`Kategori "${cat.name}" akan dihapus dari daftar pilihan kategori.`}
                        confirmLabel="Ya, Hapus"
                        tone="danger"
                        triggerAriaLabel={`Hapus kategori ${cat.name}`}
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
              basePath="/admin/kategori"
              extraParams={{ q: resolvedParams.q }}
            />
          </>
        )}
      </div>
    </div>
  );
}
