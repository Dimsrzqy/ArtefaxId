"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  createCategoryAction,
  updateCategoryAction,
  type CategoryActionState,
} from "@/app/actions/categories";

const initialState: CategoryActionState = {};

export function AddCategoryModal() {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(
    createCategoryAction,
    initialState
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (state.success && open) {
      formRef.current?.reset();
      const t = window.setTimeout(() => setOpen(false), 700);
      return () => window.clearTimeout(t);
    }
  }, [state.success, open]);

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
        <span>Tambah Kategori</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Tutup modal tambah kategori"
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-category-title"
            className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-border bg-surface text-left shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <h2
                  id="add-category-title"
                  className="text-base font-bold text-ink"
                >
                  Tambah Kategori Barang
                </h2>
                <p className="text-xs text-ink-muted">
                  Kategori baru akan muncul di pilihan form Inventori.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                &times;
              </button>
            </div>

            <form
              ref={formRef}
              action={formAction}
              className="space-y-4 px-6 py-5"
            >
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

              <div className="space-y-1.5">
                <label
                  htmlFor="category-name"
                  className="block text-xs font-semibold text-ink"
                >
                  Nama Kategori <span className="text-danger-ink">*</span>
                </label>
                <input
                  id="category-name"
                  name="name"
                  type="text"
                  required
                  placeholder="Contoh: Kamera & Dokumentasi"
                  className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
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
      )}
    </>
  );
}

export function EditCategoryModal({
  category,
}: {
  category: { id: string; name: string };
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(
    updateCategoryAction,
    initialState
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (state.success && open) {
      const t = window.setTimeout(() => setOpen(false), 700);
      return () => window.clearTimeout(t);
    }
  }, [state.success, open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Edit kategori ${category.name}`}
        title="Edit"
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-brand/25 bg-brand/8 text-brand transition-colors duration-150 hover:bg-brand/15"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Tutup modal edit kategori"
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`edit-cat-title-${category.id}`}
            className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-border bg-surface text-left shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <h2
                  id={`edit-cat-title-${category.id}`}
                  className="text-base font-bold text-ink"
                >
                  Edit Kategori
                </h2>
                <p className="text-xs text-ink-muted">
                  Nama kategori pada barang inventori terkait akan ikut
                  disesuaikan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                &times;
              </button>
            </div>

            <form action={formAction} className="space-y-4 px-6 py-5">
              <input type="hidden" name="category_id" value={category.id} />
              <input type="hidden" name="old_name" value={category.name} />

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

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink">
                  Nama Kategori
                </label>
                <input
                  name="name"
                  type="text"
                  required
                  defaultValue={category.name}
                  className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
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
      )}
    </>
  );
}
