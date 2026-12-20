"use client";

import {
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  createItemAction,
  updateItemAction,
  type ItemActionState,
} from "@/app/actions/items";
import { generateNextItemCode } from "@/lib/item-code";

const initialState: ItemActionState = {};

const DEFAULT_CATEGORIES = [
  "Audio",
  "Lighting",
  "Visual / LED",
  "Kabel & Kelistrikan",
  "Rigging & Panggung",
  "Perlengkapan Lainnya",
];

function AddItemDialog({
  categoryOptions,
  existingCodes,
  onClose,
}: {
  categoryOptions: string[];
  existingCodes: string[];
  onClose: () => void;
}) {
  const [selectedCategory, setSelectedCategory] = useState(
    categoryOptions[0] ?? "Audio"
  );
  const [state, formAction, isPending] = useActionState(
    createItemAction,
    initialState
  );

  const activeCategory = categoryOptions.includes(selectedCategory)
    ? selectedCategory
    : (categoryOptions[0] ?? "Audio");

  const autoCode = useMemo(
    () => generateNextItemCode(activeCategory, existingCodes),
    [activeCategory, existingCodes]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!state.success) return;
    const t = window.setTimeout(onClose, 500);
    return () => window.clearTimeout(t);
  }, [state.success, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Tutup modal tambah barang"
        onClick={onClose}
        className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-item-title"
        className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-surface text-left shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 id="add-item-title" className="text-base font-bold text-ink">
              Tambah Barang Inventori
            </h2>
            <p className="text-xs text-ink-muted">
              Pilih kategori agar kode barang terisi otomatis, lalu lengkapi
              nama dan stok.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            &times;
          </button>
        </div>

        <form action={formAction} className="space-y-4 px-6 py-5">
          {state.error && (
            <div
              role="alert"
              className="rounded-xl border border-danger-ink/25 bg-danger-bg px-3.5 py-2.5 text-xs text-danger-ink"
            >
              {state.error}
            </div>
          )}
          {state.success && (
            <div
              role="status"
              className="rounded-xl border border-success-ink/25 bg-success-bg px-3.5 py-2.5 text-xs text-success-ink"
            >
              {state.success}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[150px_1fr]">
            <div className="space-y-1.5">
              <label
                htmlFor="item-code"
                className="block text-xs font-semibold text-ink"
              >
                Kode Otomatis
              </label>
              <input
                id="item-code"
                name="code"
                type="text"
                readOnly
                value={autoCode}
                aria-readonly="true"
                className="min-h-11 w-full cursor-default rounded-xl border border-border bg-surface-muted/80 px-3.5 text-sm font-semibold uppercase tabular-nums text-brand focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="item-name"
                className="block text-xs font-semibold text-ink"
              >
                Nama Barang <span className="text-danger-ink">*</span>
              </label>
              <input
                id="item-name"
                name="name"
                type="text"
                required
                placeholder="Contoh: Kamera Sony A7III"
                className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="item-category"
              className="block text-xs font-semibold text-ink"
            >
              Kategori <span className="text-danger-ink">*</span>
            </label>
            <select
              id="item-category"
              name="category"
              value={activeCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="min-h-11 w-full cursor-pointer rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
            >
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="item-qty"
                className="block text-xs font-semibold text-ink"
              >
                Jumlah Stok <span className="text-danger-ink">*</span>
              </label>
              <input
                id="item-qty"
                name="total_qty"
                type="number"
                min={0}
                defaultValue={1}
                required
                className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="item-condition"
                className="block text-xs font-semibold text-ink"
              >
                Kondisi
              </label>
              <select
                id="item-condition"
                name="condition"
                defaultValue="baik"
                className="min-h-11 w-full cursor-pointer rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
              >
                <option value="baik">Baik</option>
                <option value="rusak">Rusak</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 cursor-pointer rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-ink hover:bg-surface-muted"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
            >
              {isPending ? "Menyimpan..." : "Simpan Barang"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AddItemModal({
  categories,
  existingCodes = [],
}: {
  categories?: string[];
  existingCodes?: string[];
}) {
  const categoryOptions =
    categories && categories.length > 0 ? categories : DEFAULT_CATEGORIES;
  const [open, setOpen] = useState(false);
  const handleClose = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink shadow-xs transition-colors duration-150 hover:bg-accent-hover"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
        <span>Tambah Barang</span>
      </button>

      {open && (
        <AddItemDialog
          categoryOptions={categoryOptions}
          existingCodes={existingCodes}
          onClose={handleClose}
        />
      )}
    </>
  );
}

interface EditableItem {
  id: string;
  code: string;
  name: string;
  category: string;
  total_qty: number;
  condition: "baik" | "rusak";
}

function EditItemDialog({
  item,
  categoryOptions,
  existingCodes,
  onClose,
}: {
  item: EditableItem;
  categoryOptions: string[];
  existingCodes: string[];
  onClose: () => void;
}) {
  const [selectedCategory, setSelectedCategory] = useState(item.category);
  const [state, formAction, isPending] = useActionState(
    updateItemAction,
    initialState
  );

  const previewCode = useMemo(() => {
    if (selectedCategory === item.category) return item.code;
    const otherCodes = existingCodes.filter((c) => c !== item.code);
    return generateNextItemCode(selectedCategory, otherCodes);
  }, [selectedCategory, item.category, item.code, existingCodes]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!state.success) return;
    const t = window.setTimeout(onClose, 500);
    return () => window.clearTimeout(t);
  }, [state.success, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Tutup modal edit barang"
        onClick={onClose}
        className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`edit-item-title-${item.id}`}
        className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-surface text-left shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2
              id={`edit-item-title-${item.id}`}
              className="text-base font-bold text-ink"
            >
              Edit Barang &amp; Tambah Stok
            </h2>
            <p className="text-xs tabular-nums text-ink-muted">
              Kode: <strong className="text-brand">{previewCode}</strong>{" "}
              &bull; Total stok saat ini: {item.total_qty}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            &times;
          </button>
        </div>

        <form action={formAction} className="space-y-4 px-6 py-5">
          <input type="hidden" name="item_id" value={item.id} />

          {state.error && (
            <div
              role="alert"
              className="rounded-xl border border-danger-ink/25 bg-danger-bg px-3.5 py-2.5 text-xs text-danger-ink"
            >
              {state.error}
            </div>
          )}
          {state.success && (
            <div
              role="status"
              className="rounded-xl border border-success-ink/25 bg-success-bg px-3.5 py-2.5 text-xs text-success-ink"
            >
              {state.success}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[150px_1fr]">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink">
                Kode Otomatis
              </label>
              <input
                type="text"
                readOnly
                value={previewCode}
                aria-readonly="true"
                className="min-h-11 w-full cursor-default rounded-xl border border-border bg-surface-muted/80 px-3.5 text-sm font-semibold uppercase tabular-nums text-brand focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink">
                Nama Barang
              </label>
              <input
                name="name"
                type="text"
                required
                defaultValue={item.name}
                className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink">
                Kategori
              </label>
              <select
                name="category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="min-h-11 w-full cursor-pointer rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink">
                Kondisi
              </label>
              <select
                name="condition"
                defaultValue={item.condition}
                className="min-h-11 w-full cursor-pointer rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
              >
                <option value="baik">Baik</option>
                <option value="rusak">Rusak</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 rounded-xl border border-border bg-bg/50 p-3.5">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink">
                Tambah Stok (+)
              </label>
              <input
                name="add_stock"
                type="number"
                min={0}
                defaultValue={0}
                className="min-h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm tabular-nums text-ink focus:border-brand"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink">
                Catatan Stok
              </label>
              <input
                name="stock_notes"
                type="text"
                placeholder="Contoh: Pembelian baru"
                className="min-h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs text-ink focus:border-brand"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 cursor-pointer rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-ink hover:bg-surface-muted"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
            >
              {isPending ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function EditItemModal({
  item,
  categories,
  existingCodes = [],
}: {
  item: EditableItem;
  categories?: string[];
  existingCodes?: string[];
}) {
  const baseCategories =
    categories && categories.length > 0 ? categories : DEFAULT_CATEGORIES;
  const categoryOptions = baseCategories.includes(item.category)
    ? baseCategories
    : [item.category, ...baseCategories];
  const [open, setOpen] = useState(false);
  const handleClose = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Edit barang ${item.name}`}
        title="Edit / Tambah Stok"
        className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-brand/25 bg-brand/8 text-brand transition-colors duration-150 hover:bg-brand/15 sm:h-9 sm:w-9"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      </button>

      {open && (
        <EditItemDialog
          item={item}
          categoryOptions={categoryOptions}
          existingCodes={existingCodes}
          onClose={handleClose}
        />
      )}
    </>
  );
}
