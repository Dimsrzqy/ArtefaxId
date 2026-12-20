"use client";

import {
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createLoanAction, type LoanActionState } from "@/app/actions/loans";

export interface AvailableItemOption {
  id: string;
  code: string;
  name: string;
  available: number;
}

export interface EventOption {
  id: string;
  title: string;
}

const initialState: LoanActionState = {};

function KaryawanBorrowDialog({
  items,
  fixedEventId,
  fixedEventTitle,
  events,
  onClose,
}: {
  items: AvailableItemOption[];
  fixedEventId?: string;
  fixedEventTitle?: string;
  events?: EventOption[];
  onClose: () => void;
}) {
  const [state, formAction, isPending] = useActionState(
    createLoanAction,
    initialState
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedQtyById, setSelectedQtyById] = useState<
    Record<string, number>
  >({});
  const pickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (detailOpen) {
          setDetailOpen(false);
        } else if (dropdownOpen) {
          setDropdownOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, dropdownOpen, detailOpen]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button[type="submit"]')) {
        return;
      }
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [dropdownOpen]);

  useEffect(() => {
    if (!state.success) return;
    const timer = window.setTimeout(onClose, 500);
    return () => window.clearTimeout(timer);
  }, [state.success, onClose]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q)
    );
  }, [items, searchQuery]);

  const selectedPayload = useMemo(
    () =>
      Object.entries(selectedQtyById)
        .filter(([, q]) => q > 0)
        .map(([item_id, qty]) => ({ item_id, qty })),
    [selectedQtyById]
  );

  const selectedUnitCount = useMemo(
    () => selectedPayload.reduce((sum, row) => sum + row.qty, 0),
    [selectedPayload]
  );

  const toggleItem = (item: AvailableItemOption) => {
    if (item.available <= 0) return;
    setSelectedQtyById((prev) => {
      if (prev[item.id]) {
        const next = { ...prev };
        delete next[item.id];
        return next;
      }
      return { ...prev, [item.id]: 1 };
    });
  };

  const setItemQty = (item: AvailableItemOption, nextQty: number) => {
    const clamped = Math.min(
      Math.max(Math.floor(nextQty) || 1, 1),
      item.available
    );
    setSelectedQtyById((prev) => ({ ...prev, [item.id]: clamped }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Tutup form catat barang"
        onClick={onClose}
        className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Catat Barang Dibawa"
        className="relative z-10 flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-border bg-surface shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-ink">
              Catat Barang Dibawa
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {fixedEventTitle
                ? `Event: ${fixedEventTitle}`
                : "Cari dan centang satu atau beberapa barang sekaligus."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border text-ink-muted hover:bg-surface-muted hover:text-ink"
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
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form
          action={formAction}
          className="flex flex-1 flex-col overflow-hidden"
        >
          {fixedEventId && (
            <input type="hidden" name="event_id" value={fixedEventId} />
          )}
          <input
            type="hidden"
            name="items_json"
            value={JSON.stringify(selectedPayload)}
          />

          <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            {state.error && (
              <div
                role="alert"
                className="rounded-xl border border-danger-ink/25 bg-danger-bg px-3.5 py-2.5 text-xs font-medium text-danger-ink"
              >
                {state.error}
              </div>
            )}
            {state.success && (
              <div
                role="status"
                className="rounded-xl border border-success-ink/25 bg-success-bg px-3.5 py-2.5 text-xs font-medium text-success-ink"
              >
                {state.success}
              </div>
            )}

            <div ref={pickerRef} className="relative space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="borrow-search"
                  className="text-xs font-semibold text-ink"
                >
                  Cari &amp; Pilih Barang Inventori
                </label>
                {selectedPayload.length > 0 && (
                  <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-brand">
                    {selectedPayload.length} barang &bull; {selectedUnitCount}{" "}
                    unit
                  </span>
                )}
              </div>

              <div className="relative">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <input
                  id="borrow-search"
                  type="search"
                  value={searchQuery}
                  onFocus={() => setDropdownOpen(true)}
                  onClick={() => setDropdownOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setDropdownOpen(true);
                  }}
                  placeholder="Klik untuk mencari nama atau kode barang..."
                  aria-expanded={dropdownOpen}
                  className="min-h-11 w-full rounded-xl border border-border bg-bg pr-9 pl-9 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
                />
                <button
                  type="button"
                  onClick={() => setDropdownOpen((prev) => !prev)}
                  aria-label={
                    dropdownOpen ? "Tutup daftar barang" : "Buka daftar barang"
                  }
                  className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className={`h-4 w-4 transition-transform duration-150 ${
                      dropdownOpen ? "rotate-180" : ""
                    }`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
              </div>

              {dropdownOpen && (
                <div className="max-h-56 divide-y divide-border overflow-y-auto rounded-xl border border-border bg-surface shadow-lg">
                  {filteredItems.length === 0 ? (
                    <p className="px-4 py-5 text-center text-xs text-ink-muted">
                      Tidak ada barang yang sesuai dengan pencarian.
                    </p>
                  ) : (
                    filteredItems.map((item) => {
                      const isOut = item.available <= 0;
                      const qty = selectedQtyById[item.id] ?? 0;
                      const isSelected = qty > 0;

                      return (
                        <label
                          key={item.id}
                          htmlFor={`borrow-item-${item.id}`}
                          className={`flex items-center gap-2.5 px-3 py-2.5 text-xs transition-colors ${
                            isOut
                              ? "cursor-not-allowed bg-surface-muted/60 opacity-70"
                              : isSelected
                                ? "cursor-pointer bg-brand/6"
                                : "cursor-pointer hover:bg-surface-muted/50"
                          }`}
                        >
                          <input
                            id={`borrow-item-${item.id}`}
                            type="checkbox"
                            disabled={isOut}
                            checked={isSelected}
                            onChange={() => toggleItem(item)}
                            className="h-5 w-5 shrink-0 cursor-pointer rounded border-border accent-brand disabled:cursor-not-allowed"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-ink">
                              <span className="mr-1.5 rounded border border-border bg-bg px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-brand">
                                {item.code}
                              </span>
                              {item.name}
                            </p>
                            <p
                              className={`mt-0.5 text-[11px] tabular-nums ${
                                isOut
                                  ? "font-medium text-danger-ink"
                                  : "text-ink-muted"
                              }`}
                            >
                              {isOut
                                ? "Stok habis"
                                : `Stok tersedia: ${item.available}`}
                            </p>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {selectedPayload.length > 0 && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-bg/50 px-3.5 py-2.5 text-xs">
                <p className="font-medium text-ink">
                  <span className="font-semibold tabular-nums">
                    {selectedPayload.length} barang
                  </span>{" "}
                  dipilih{" "}
                  <span className="tabular-nums text-ink-muted">
                    ({selectedUnitCount} unit)
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => setDetailOpen(true)}
                  className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg border border-brand/25 bg-surface px-3 text-xs font-semibold text-brand transition-colors hover:bg-brand/8"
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
                    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                  <span>Detail</span>
                </button>
              </div>
            )}

            {!fixedEventId && events && events.length > 0 && (
              <div className="space-y-1.5">
                <label
                  htmlFor="borrow-event"
                  className="block text-xs font-semibold text-ink"
                >
                  Untuk Event (Opsional)
                </label>
                <select
                  id="borrow-event"
                  name="event_id"
                  defaultValue=""
                  className="min-h-11 w-full cursor-pointer rounded-xl border border-border bg-bg px-3 text-sm text-ink focus:border-brand focus:bg-surface"
                >
                  <option value="">Tidak terkait event tertentu</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex gap-2 border-t border-border px-5 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 flex-1 cursor-pointer rounded-xl border border-border bg-surface text-sm font-medium text-ink hover:bg-surface-muted"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending || selectedPayload.length === 0}
              className="min-h-11 flex-1 cursor-pointer rounded-xl bg-accent text-sm font-semibold text-accent-ink shadow-xs transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPending
                ? "Menyimpan..."
                : selectedPayload.length > 0
                  ? `Simpan (${selectedPayload.length})`
                  : "Simpan"}
            </button>
          </div>
        </form>
      </div>

      {detailOpen && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center p-0 sm:items-center sm:p-4">
          <button
            type="button"
            aria-label="Tutup detail barang dipilih"
            onClick={() => setDetailOpen(false)}
            className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Detail Barang Dipilih"
            className="relative z-10 flex max-h-[80dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-border bg-surface shadow-xl sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-ink">
                  Detail Barang Dipilih
                </h3>
                <p className="mt-0.5 text-xs tabular-nums text-ink-muted">
                  {selectedPayload.length} barang &bull; {selectedUnitCount}{" "}
                  unit
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailOpen(false)}
                aria-label="Tutup"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                &times;
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {selectedPayload.length === 0 ? (
                <p className="py-4 text-center text-xs text-ink-muted">
                  Belum ada barang yang dipilih.
                </p>
              ) : (
                <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-bg/40">
                  {selectedPayload.map((row) => {
                    const item = items.find((i) => i.id === row.item_id);
                    if (!item) return null;
                    return (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 bg-surface px-3 py-2.5 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-ink">
                            <span className="mr-1.5 rounded border border-border bg-bg px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-brand">
                              {item.code}
                            </span>
                            {item.name}
                          </p>
                          <p className="mt-0.5 text-[11px] tabular-nums text-ink-muted">
                            Tersedia: {item.available}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setItemQty(item, row.qty - 1)}
                            aria-label={`Kurangi jumlah ${item.name}`}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg text-sm font-semibold text-ink hover:bg-surface-muted"
                          >
                            &minus;
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={item.available}
                            value={row.qty}
                            onChange={(e) =>
                              setItemQty(item, Number(e.target.value))
                            }
                            aria-label={`Jumlah ${item.name}`}
                            className="h-8 w-12 rounded-lg border border-border bg-surface text-center text-xs font-semibold tabular-nums text-ink focus:border-brand"
                          />
                          <button
                            type="button"
                            onClick={() => setItemQty(item, row.qty + 1)}
                            disabled={row.qty >= item.available}
                            aria-label={`Tambah jumlah ${item.name}`}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg text-sm font-semibold text-ink hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            +
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleItem(item)}
                            aria-label={`Hapus ${item.name} dari pilihan`}
                            className="ml-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-danger-ink hover:bg-danger-bg/60"
                          >
                            &times;
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex justify-end border-t border-border px-5 py-3.5">
              <button
                type="button"
                onClick={() => setDetailOpen(false)}
                className="min-h-10 cursor-pointer rounded-xl bg-brand px-4 text-xs font-semibold text-brand-ink hover:bg-brand-hover"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function KaryawanBorrowModal({
  items,
  fixedEventId,
  fixedEventTitle,
  events,
  buttonLabel = "Catat Barang Dibawa",
  compact = false,
  inline = false,
}: {
  items: AvailableItemOption[];
  fixedEventId?: string;
  fixedEventTitle?: string;
  events?: EventOption[];
  buttonLabel?: string;
  compact?: boolean;
  inline?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const handleClose = useCallback(() => setOpen(false), []);

  const buttonClass = compact
    ? "flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-brand/25 bg-brand/8 px-3.5 text-sm font-semibold text-brand transition-colors hover:bg-brand/15"
    : inline
      ? "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink shadow-xs transition-colors duration-150 hover:bg-accent-hover"
      : "flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink shadow-xs transition-colors hover:bg-accent-hover";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={buttonClass}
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
        <span>{buttonLabel}</span>
      </button>

      {open && (
        <KaryawanBorrowDialog
          items={items}
          fixedEventId={fixedEventId}
          fixedEventTitle={fixedEventTitle}
          events={events}
          onClose={handleClose}
        />
      )}
    </>
  );
}
