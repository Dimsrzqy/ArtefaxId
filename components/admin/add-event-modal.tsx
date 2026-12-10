"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createEventAction, type EventActionState } from "@/app/actions/events";

interface EmployeeOption {
  id: string;
  full_name: string;
}

const initialState: EventActionState = {};

export function AddEventModal({
  employees,
}: {
  employees: EmployeeOption[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(
    createEventAction,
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
      const timer = window.setTimeout(() => setOpen(false), 700);
      return () => window.clearTimeout(timer);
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
        <span>Tambah Event</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Tutup modal tambah event"
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-event-title"
            className="relative z-10 flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <h2
                  id="add-event-title"
                  className="text-base font-bold text-ink"
                >
                  Tambah Event Baru
                </h2>
                <p className="text-xs text-ink-muted">
                  Isi jadwal (WIB), lokasi, sharelok, dan karyawan yang
                  ditugaskan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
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
              ref={formRef}
              action={formAction}
              className="flex-1 space-y-4 overflow-y-auto px-6 py-5"
            >
              {state.error && (
                <div
                  role="alert"
                  className="rounded-xl border border-danger-ink/25 bg-danger-bg px-4 py-3 text-sm text-danger-ink"
                >
                  {state.error}
                </div>
              )}

              {state.success && (
                <div
                  role="status"
                  className="rounded-xl border border-success-ink/25 bg-success-bg px-4 py-3 text-sm text-success-ink"
                >
                  {state.success}
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="event-title"
                  className="block text-xs font-semibold text-ink"
                >
                  Judul Event <span className="text-danger-ink">*</span>
                </label>
                <input
                  id="event-title"
                  name="title"
                  type="text"
                  required
                  placeholder="Contoh: Gala Dinner Perusahaan"
                  className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="event-client-name"
                    className="block text-xs font-semibold text-ink"
                  >
                    Nama Klien
                  </label>
                  <input
                    id="event-client-name"
                    name="client_name"
                    type="text"
                    placeholder="Contoh: PT Nusantara Jaya"
                    className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="event-client-wa"
                    className="block text-xs font-semibold text-ink"
                  >
                    Nomor WA Klien
                  </label>
                  <input
                    id="event-client-wa"
                    name="client_whatsapp"
                    type="tel"
                    inputMode="tel"
                    placeholder="Contoh: 081234567890"
                    className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm tabular-nums text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="event-location"
                    className="block text-xs font-semibold text-ink"
                  >
                    Tempat / Lokasi <span className="text-danger-ink">*</span>
                  </label>
                  <input
                    id="event-location"
                    name="location_name"
                    type="text"
                    required
                    placeholder="Contoh: Hotel Majapahit, Surabaya"
                    className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="event-pic"
                    className="block text-xs font-semibold text-ink"
                  >
                    PIC Barang (Penanggung Jawab)
                  </label>
                  <select
                    id="event-pic"
                    name="pic_employee_id"
                    defaultValue=""
                    className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
                  >
                    <option value="">Pilih PIC karyawan</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="event-starts-at"
                    className="block text-xs font-semibold text-ink"
                  >
                    Waktu Mulai (WIB) <span className="text-danger-ink">*</span>
                  </label>
                  <input
                    id="event-starts-at"
                    name="starts_at"
                    type="datetime-local"
                    required
                    className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="event-ends-at"
                    className="block text-xs font-semibold text-ink"
                  >
                    Waktu Selesai (WIB){" "}
                    <span className="text-danger-ink">*</span>
                  </label>
                  <input
                    id="event-ends-at"
                    name="ends_at"
                    type="datetime-local"
                    required
                    className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="event-shareloc"
                  className="block text-xs font-semibold text-ink"
                >
                  Link Sharelok (wajib https://)
                </label>
                <input
                  id="event-shareloc"
                  name="shareloc_url"
                  type="url"
                  placeholder="https://maps.google.com/..."
                  className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
                />
              </div>

              {employees.length > 0 && (
                <fieldset className="space-y-2">
                  <legend className="text-xs font-semibold text-ink">
                    Tugaskan Karyawan Aktif
                  </legend>
                  <div className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto rounded-xl border border-border bg-bg/50 p-3 sm:grid-cols-2">
                    {employees.map((emp) => (
                      <label
                        key={emp.id}
                        className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-ink hover:bg-surface"
                      >
                        <input
                          type="checkbox"
                          name="employee_ids"
                          value={emp.id}
                          className="h-4 w-4 rounded border-border accent-brand"
                        />
                        <span className="truncate">{emp.full_name}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="event-initial-income"
                    className="block text-xs font-semibold text-ink"
                  >
                    Uang Masuk / DP Awal (Rp)
                  </label>
                  <input
                    id="event-initial-income"
                    name="initial_income"
                    type="text"
                    inputMode="numeric"
                    placeholder="Contoh: 5000000"
                    className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm tabular-nums text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="event-initial-income-note"
                    className="block text-xs font-semibold text-ink"
                  >
                    Keterangan Pembayaran
                  </label>
                  <input
                    id="event-initial-income-note"
                    name="initial_income_note"
                    type="text"
                    placeholder="Contoh: DP 50% klien"
                    className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="event-notes"
                  className="block text-xs font-semibold text-ink"
                >
                  Catatan
                </label>
                <textarea
                  id="event-notes"
                  name="notes"
                  rows={2}
                  placeholder="Dresscode, briefing, atau kebutuhan khusus..."
                  className="w-full rounded-xl border border-border bg-bg/60 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="min-h-11 cursor-pointer rounded-xl border border-border bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-muted"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="min-h-11 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isPending ? "Menyimpan..." : "Simpan Event"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
