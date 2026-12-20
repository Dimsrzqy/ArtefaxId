"use client";

import Link from "next/link";
import { useActionState, useCallback, useEffect, useState } from "react";
import { updateEventAction, type EventActionState } from "@/app/actions/events";

interface EditableEvent {
  id: string;
  title: string;
  location_name: string;
  shareloc_url: string | null;
  starts_at: string;
  ends_at: string;
  notes?: string | null;
  status: "terjadwal" | "berlangsung" | "selesai" | "dibatalkan";
}

const initialState: EventActionState = {};

function toWibInputValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const wib = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 16);
}

function EditEventDialog({
  event,
  onClose,
}: {
  event: EditableEvent;
  onClose: () => void;
}) {
  const [state, formAction, isPending] = useActionState(
    updateEventAction,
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
    const t = window.setTimeout(onClose, 500);
    return () => window.clearTimeout(t);
  }, [state.success, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Tutup modal edit event"
        onClick={onClose}
        className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
      />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`edit-event-title-${event.id}`}
            className="relative z-10 flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-surface text-left shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <h2
                  id={`edit-event-title-${event.id}`}
                  className="text-base font-bold text-ink"
                >
                  Edit Event
                </h2>
                <p className="text-xs text-ink-muted">
                  Ubah jadwal, lokasi, status, atau buka detail tim &amp;
                  keuangan.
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

            <form
              action={formAction}
              className="flex-1 space-y-4 overflow-y-auto px-6 py-5"
            >
              <input type="hidden" name="event_id" value={event.id} />

              {state.error && (
                <div
                  role="alert"
                  className="rounded-xl border border-danger-ink/25 bg-danger-bg px-4 py-3 text-xs text-danger-ink"
                >
                  {state.error}
                </div>
              )}
              {state.success && (
                <div
                  role="status"
                  className="rounded-xl border border-success-ink/25 bg-success-bg px-4 py-3 text-xs text-success-ink"
                >
                  {state.success}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink">
                  Judul Event
                </label>
                <input
                  name="title"
                  type="text"
                  required
                  defaultValue={event.title}
                  className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-ink">
                    Tempat / Lokasi
                  </label>
                  <input
                    name="location_name"
                    type="text"
                    required
                    defaultValue={event.location_name}
                    className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-ink">
                    Status Event
                  </label>
                  <select
                    name="status"
                    defaultValue={event.status}
                    className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
                  >
                    <option value="terjadwal">Terjadwal</option>
                    <option value="berlangsung">Berlangsung</option>
                    <option value="selesai">Selesai</option>
                    <option value="dibatalkan">Dibatalkan</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-ink">
                    Waktu Mulai (WIB)
                  </label>
                  <input
                    name="starts_at"
                    type="datetime-local"
                    required
                    defaultValue={toWibInputValue(event.starts_at)}
                    className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-ink">
                    Waktu Selesai (WIB)
                  </label>
                  <input
                    name="ends_at"
                    type="datetime-local"
                    required
                    defaultValue={toWibInputValue(event.ends_at)}
                    className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink">
                  Link Sharelok (wajib https://)
                </label>
                <input
                  name="shareloc_url"
                  type="url"
                  defaultValue={event.shareloc_url ?? ""}
                  placeholder="https://maps.google.com/..."
                  className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink">
                  Catatan
                </label>
                <textarea
                  name="notes"
                  rows={2}
                  defaultValue={event.notes ?? ""}
                  className="w-full rounded-xl border border-border bg-bg/60 px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:bg-surface"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                <Link
                  href={`/admin/event/${event.id}`}
                  onClick={onClose}
                  className="text-xs font-semibold text-brand hover:text-brand-hover"
                >
                  Kelola Tim, Barang &amp; Keuangan &rarr;
                </Link>
                <div className="flex items-center gap-2">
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
              </div>
            </form>
          </div>
        </div>
  );
}

export function EditEventModal({ event }: { event: EditableEvent }) {
  const [open, setOpen] = useState(false);
  const handleClose = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Edit event ${event.title}`}
        title="Edit"
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-brand/25 bg-brand/8 text-brand transition-colors duration-150 hover:bg-brand/15"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      </button>

      {open && <EditEventDialog event={event} onClose={handleClose} />}
    </>
  );
}
