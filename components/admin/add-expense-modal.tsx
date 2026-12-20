"use client";

import {
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  addEventTransactionAction,
  type EventActionState,
} from "@/app/actions/events";
import { EXPENSE_CATEGORIES } from "@/lib/expense-categories";

export interface ExpenseEventOption {
  id: string;
  title: string;
  startsAt: string;
  status: "terjadwal" | "berlangsung" | "selesai" | "dibatalkan";
  hasSalary: boolean;
}

const CATEGORY_HINTS: Record<string, string> = {
  "Gaji Karyawan (Total)":
    "Mis. Total gaji seluruh kru event (tidak perlu per orang)",
  "Sewa Alat": "Mis. Sewa kamera NX200 / HT / lighting tambahan",
  "Beli Alat / Perlengkapan":
    "Mis. Beli kabel XLR, baterai, lakban, atau memori",
  Transportasi: "Mis. Bensin, tol, parkir, atau sewa mobil operasional",
  Konsumsi: "Mis. Makan siang & minum tim selama event",
  Lainnya: "Mis. Biaya tak terduga atau operasional event lainnya",
};

const initialState: EventActionState = {};

function formatRupiahDigits(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  if (!digits) return "";
  return new Intl.NumberFormat("id-ID").format(Number(digits));
}

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
}

function AddExpenseDialog({
  events,
  onClose,
}: {
  events: ExpenseEventOption[];
  onClose: () => void;
}) {
  const [selectedEventId, setSelectedEventId] = useState("");
  const [eventSearch, setEventSearch] = useState("");
  const [eventPickerOpen, setEventPickerOpen] = useState(false);
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amountInput, setAmountInput] = useState("");
  const [description, setDescription] = useState("");
  const [state, formAction, isPending] = useActionState(
    addEventTransactionAction,
    initialState
  );
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (eventPickerOpen) {
          setEventPickerOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, eventPickerOpen]);

  useEffect(() => {
    if (!eventPickerOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button[type="submit"]')) return;
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setEventPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [eventPickerOpen]);

  useEffect(() => {
    if (!state.success) return;
    router.refresh();
    const timer = window.setTimeout(onClose, 450);
    return () => window.clearTimeout(timer);
  }, [state.success, router, onClose]);

  const selectedEvent = useMemo(
    () => events.find((ev) => ev.id === selectedEventId) ?? null,
    [events, selectedEventId]
  );

  const sortedEvents = useMemo(() => {
    const active: ExpenseEventOption[] = [];
    const past: ExpenseEventOption[] = [];
    for (const ev of events) {
      if (ev.status === "terjadwal" || ev.status === "berlangsung") {
        active.push(ev);
      } else {
        past.push(ev);
      }
    }
    return [...active, ...past];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    if (!q) return sortedEvents.slice(0, 10);
    return sortedEvents.filter((ev) => ev.title.toLowerCase().includes(q));
  }, [sortedEvents, eventSearch]);

  const activeFiltered = filteredEvents.filter(
    (ev) => ev.status === "terjadwal" || ev.status === "berlangsung"
  );
  const pastFiltered = filteredEvents.filter(
    (ev) => ev.status !== "terjadwal" && ev.status !== "berlangsung"
  );

  const hiddenCount =
    !eventSearch.trim() && sortedEvents.length > 10
      ? sortedEvents.length - 10
      : 0;

  const todayWib = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Asia/Jakarta",
  });

  const renderEventOption = (ev: ExpenseEventOption) => {
    const isSelected = ev.id === selectedEventId;
    return (
      <button
        key={ev.id}
        type="button"
        onClick={() => {
          setSelectedEventId(ev.id);
          setEventPickerOpen(false);
          setEventSearch("");
        }}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
          isSelected ? "bg-brand/8 font-semibold text-brand" : "hover:bg-surface-muted/70"
        }`}
      >
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">{ev.title}</p>
          <p className="text-[11px] tabular-nums text-ink-muted">
            {formatShortDate(ev.startsAt)} &bull; {ev.status}
          </p>
        </div>
        {ev.hasSalary && (
          <span className="shrink-0 whitespace-nowrap rounded-full bg-warning-bg px-2 py-0.5 text-[10px] font-semibold text-warning-ink">
            Gaji tercatat
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Tutup modal tambah pengeluaran"
        onClick={onClose}
        className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tambah Pengeluaran Event"
        className="relative z-10 flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-border bg-surface text-left shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-ink">
              Tambah Pengeluaran
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Catat total gaji karyawan, sewa, beli perlengkapan, atau biaya
              lainnya.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            &times;
          </button>
        </div>

        <form
          action={formAction}
          className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4"
        >
          <input type="hidden" name="type" value="keluar" />
          <input type="hidden" name="event_id" value={selectedEventId} />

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

          <div ref={pickerRef} className="space-y-1.5">
            <label
              htmlFor="expense-event-search"
              className="block text-xs font-semibold text-ink"
            >
              Event (Opsional)
            </label>

            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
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
                  id="expense-event-search"
                  type="search"
                  value={
                    eventPickerOpen
                      ? eventSearch
                      : (selectedEvent?.title ?? "Umum / Tidak terkait event")
                  }
                  onFocus={() => setEventPickerOpen(true)}
                  onClick={() => setEventPickerOpen(true)}
                  onChange={(e) => {
                    setEventSearch(e.target.value);
                    setEventPickerOpen(true);
                  }}
                  placeholder="Cari nama event..."
                  aria-expanded={eventPickerOpen}
                  className={`min-h-11 w-full rounded-xl border border-border bg-bg pr-9 pl-9 text-sm focus:border-brand focus:bg-surface ${
                    selectedEvent && !eventPickerOpen
                      ? "font-semibold text-ink"
                      : "text-ink-muted"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setEventPickerOpen((prev) => !prev)}
                  aria-label={
                    eventPickerOpen
                      ? "Tutup daftar event"
                      : "Buka daftar event"
                  }
                  className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className={`h-4 w-4 transition-transform duration-150 ${
                      eventPickerOpen ? "rotate-180" : ""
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

              {selectedEventId && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEventId("");
                    setEventSearch("");
                    setEventPickerOpen(false);
                  }}
                  aria-label="Hapus pilihan event"
                  title="Ubah ke Umum / Tidak terkait event"
                  className="flex h-11 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border bg-bg text-ink-muted hover:bg-surface-muted hover:text-danger-ink"
                >
                  &times;
                </button>
              )}
            </div>

            {eventPickerOpen && (
              <div className="max-h-52 divide-y divide-border overflow-y-auto rounded-xl border border-border bg-surface shadow-md">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEventId("");
                    setEventSearch("");
                    setEventPickerOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-xs ${
                    selectedEventId === ""
                      ? "bg-brand/8 font-semibold text-brand"
                      : "text-ink hover:bg-surface-muted/70"
                  }`}
                >
                  <span>Umum / Tidak terkait event</span>
                </button>

                {activeFiltered.length > 0 && (
                  <div>
                    <p className="bg-surface-muted/70 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                      Event Aktif
                    </p>
                    <div className="divide-y divide-border/70">
                      {activeFiltered.map(renderEventOption)}
                    </div>
                  </div>
                )}

                {pastFiltered.length > 0 && (
                  <div>
                    <p className="bg-surface-muted/70 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                      Event Selesai / Lainnya
                    </p>
                    <div className="divide-y divide-border/70">
                      {pastFiltered.map(renderEventOption)}
                    </div>
                  </div>
                )}

                {activeFiltered.length === 0 && pastFiltered.length === 0 && (
                  <p className="px-3 py-4 text-center text-xs text-ink-muted">
                    Event tidak ditemukan.
                  </p>
                )}

                {hiddenCount > 0 && (
                  <p className="bg-bg/60 px-3 py-1.5 text-center text-[11px] text-ink-muted">
                    Ketik nama event untuk mencari {hiddenCount} event lainnya.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="expense-category"
              className="block text-xs font-semibold text-ink"
            >
              Kategori Pengeluaran <span className="text-danger-ink">*</span>
            </label>
            <select
              id="expense-category"
              name="category"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="min-h-11 w-full cursor-pointer rounded-xl border border-border bg-bg px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-ink-muted">
              {CATEGORY_HINTS[category] ?? ""}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="expense-amount"
                className="block text-xs font-semibold text-ink"
              >
                Nominal Total (Rp) <span className="text-danger-ink">*</span>
              </label>
              <input
                id="expense-amount"
                name="amount"
                type="text"
                inputMode="numeric"
                required
                value={amountInput}
                onChange={(e) =>
                  setAmountInput(formatRupiahDigits(e.target.value))
                }
                placeholder="Contoh: 750.000"
                className="min-h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm font-semibold tabular-nums text-ink placeholder:font-normal placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="expense-date"
                className="block text-xs font-semibold text-ink"
              >
                Tanggal
              </label>
              <input
                id="expense-date"
                name="transaction_date"
                type="date"
                required
                defaultValue={todayWib}
                className="min-h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="expense-desc"
              className="block text-xs font-semibold text-ink"
            >
              Deskripsi <span className="text-danger-ink">*</span>
            </label>
            <input
              id="expense-desc"
              name="description"
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                category === "Gaji Karyawan (Total)"
                  ? "Total gaji tim event"
                  : category === "Sewa Alat"
                    ? "Nama alat yang disewa"
                    : "Keterangan pengeluaran"
              }
              className="min-h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
            />
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 flex-1 cursor-pointer rounded-xl border border-border bg-surface text-xs font-semibold text-ink hover:bg-surface-muted"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="min-h-10 flex-1 cursor-pointer rounded-xl bg-accent text-xs font-semibold text-accent-ink shadow-xs hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? "Menyimpan..." : "Simpan Pengeluaran"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AddExpenseModal({
  events,
}: {
  events: ExpenseEventOption[];
}) {
  const [open, setOpen] = useState(false);
  const handleClose = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink shadow-xs transition-colors hover:bg-accent-hover"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
        <span>Tambah Pengeluaran</span>
      </button>

      {open && <AddExpenseDialog events={events} onClose={handleClose} />}
    </>
  );
}
