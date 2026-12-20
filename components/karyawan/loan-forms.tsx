"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!state.success) return;
    const timer = window.setTimeout(onClose, 500);
    return () => window.clearTimeout(timer);
  }, [state.success, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Tutup form catat barang"
        onClick={onClose}
        className="fixed inset-0 bg-ink/45"
      />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Catat Barang Dibawa"
            className="relative z-10 w-full max-w-md rounded-t-2xl border border-border bg-surface p-5 shadow-xl sm:rounded-2xl"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-ink">
                  Catat Barang Dibawa
                </h2>
                {fixedEventTitle && (
                  <p className="text-xs text-ink-muted">
                    Event: {fixedEventTitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                &times;
              </button>
            </div>

            <form action={formAction} className="space-y-4">
              {fixedEventId && (
                <input type="hidden" name="event_id" value={fixedEventId} />
              )}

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
                  htmlFor="borrow-item"
                  className="block text-xs font-semibold text-ink"
                >
                  Barang Inventori
                </label>
                <select
                  id="borrow-item"
                  name="item_id"
                  required
                  defaultValue=""
                  className="min-h-11 w-full rounded-xl border border-border bg-bg px-3 text-sm text-ink focus:border-brand focus:bg-surface"
                >
                  <option value="" disabled>
                    Pilih barang...
                  </option>
                  {items.map((item) => (
                    <option
                      key={item.id}
                      value={item.id}
                      disabled={item.available <= 0}
                    >
                      {item.code} &mdash; {item.name} (Stok: {item.available})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="borrow-qty"
                  className="block text-xs font-semibold text-ink"
                >
                  Jumlah Dibawa
                </label>
                <input
                  id="borrow-qty"
                  name="qty"
                  type="number"
                  min={1}
                  defaultValue={1}
                  required
                  className="min-h-11 w-full rounded-xl border border-border bg-bg px-3 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface"
                />
              </div>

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
                    className="min-h-11 w-full rounded-xl border border-border bg-bg px-3 text-sm text-ink focus:border-brand focus:bg-surface"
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

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-11 flex-1 cursor-pointer rounded-xl border border-border bg-surface text-sm font-medium text-ink hover:bg-surface-muted"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isPending || items.length === 0}
                  className="min-h-11 flex-1 cursor-pointer rounded-xl bg-accent text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isPending ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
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
