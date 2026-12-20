"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  addEventAssignmentAction,
  addEventTransactionAction,
  type EventActionState,
} from "@/app/actions/events";
import { createLoanAction, type LoanActionState } from "@/app/actions/loans";

const emptyEventState: EventActionState = {};
const emptyLoanState: LoanActionState = {};

export interface AssignmentEmployeeOption {
  id: string;
  full_name: string;
  alreadyAssigned?: boolean;
  conflictLabel?: string | null;
  sameDayNote?: string | null;
}

export function AddAssignmentForm({
  eventId,
  closedReason = null,
  employees,
}: {
  eventId: string;
  closedReason?: string | null;
  employees: AssignmentEmployeeOption[];
}) {
  const [state, formAction, isPending] = useActionState(
    addEventAssignmentAction,
    emptyEventState
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state.success]);

  const isClosed = Boolean(closedReason);
  const selectableCount = employees.filter(
    (e) => !e.alreadyAssigned && !e.conflictLabel
  ).length;

  return (
    <form
      ref={formRef}
      action={formAction}
      suppressHydrationWarning
      className="space-y-3 rounded-xl border border-border bg-bg/50 p-4"
    >
      <input
        type="hidden"
        name="event_id"
        value={eventId}
        suppressHydrationWarning
      />
      <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
        Tugaskan Karyawan / PIC
      </p>

      {closedReason && (
        <p className="text-xs font-medium text-ink-muted">{closedReason}</p>
      )}

      {state.error && (
        <p role="alert" className="text-xs font-medium text-danger-ink">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="text-xs font-medium text-success-ink">
          {state.success}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <select
          name="employee_id"
          required
          defaultValue=""
          disabled={isClosed}
          suppressHydrationWarning
          aria-label="Pilih karyawan aktif"
          className="min-h-10 rounded-xl border border-border bg-surface px-3 text-xs text-ink focus:border-brand disabled:cursor-not-allowed disabled:opacity-60"
        >
          <option value="" disabled>
            Pilih karyawan aktif...
          </option>
          {employees.map((e) => {
            const disabled = Boolean(e.alreadyAssigned || e.conflictLabel);
            const suffix = e.alreadyAssigned
              ? " (Sudah ditugaskan)"
              : e.conflictLabel
                ? ` (${e.conflictLabel})`
                : e.sameDayNote
                  ? ` (${e.sameDayNote})`
                  : "";
            return (
              <option key={e.id} value={e.id} disabled={disabled}>
                {e.full_name}
                {suffix}
              </option>
            );
          })}
        </select>
        <select
          name="duty"
          defaultValue="Kru"
          disabled={isClosed}
          suppressHydrationWarning
          aria-label="Pilih tugas atau peran"
          className="min-h-10 cursor-pointer rounded-xl border border-border bg-surface px-3 text-xs text-ink focus:border-brand disabled:cursor-not-allowed disabled:opacity-60"
        >
          <option value="Kru">Kru</option>
          <option value="PIC Barang">PIC Barang</option>
        </select>
        <button
          type="submit"
          disabled={isPending || isClosed || selectableCount === 0}
          className="min-h-10 cursor-pointer rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Menambah..." : "Tugaskan"}
        </button>
      </div>
    </form>
  );
}

export function AddEventLoanForm({
  eventId,
  items,
  employees,
}: {
  eventId: string;
  items: { id: string; code: string; name: string; available: number }[];
  employees: { id: string; full_name: string }[];
}) {
  const [state, formAction, isPending] = useActionState(
    createLoanAction,
    emptyLoanState
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state.success]);

  return (
    <form
      ref={formRef}
      action={formAction}
      suppressHydrationWarning
      className="space-y-3 rounded-xl border border-border bg-bg/50 p-4"
    >
      <input
        type="hidden"
        name="event_id"
        value={eventId}
        suppressHydrationWarning
      />
      <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
        Catat Barang Dibawa ke Event
      </p>

      {state.error && (
        <p role="alert" className="text-xs font-medium text-danger-ink">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="text-xs font-medium text-success-ink">
          {state.success}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-[1.4fr_1fr_90px_auto]">
        <select
          name="item_id"
          required
          defaultValue=""
          suppressHydrationWarning
          className="min-h-10 rounded-xl border border-border bg-surface px-3 text-xs text-ink focus:border-brand"
        >
          <option value="" disabled>
            Pilih barang inventori...
          </option>
          {items.map((item) => (
            <option
              key={item.id}
              value={item.id}
              disabled={item.available <= 0}
            >
              {item.code} - {item.name} (Tersedia: {item.available})
            </option>
          ))}
        </select>

        <select
          name="employee_id"
          defaultValue=""
          suppressHydrationWarning
          className="min-h-10 rounded-xl border border-border bg-surface px-3 text-xs text-ink focus:border-brand"
        >
          <option value="">PIC: Akun Saya (Admin)</option>
          {employees.map((e) => (
            <option key={e.id} value={e.id}>
              PIC: {e.full_name}
            </option>
          ))}
        </select>

        <input
          name="qty"
          type="number"
          min={1}
          defaultValue={1}
          required
          suppressHydrationWarning
          aria-label="Jumlah barang"
          className="min-h-10 rounded-xl border border-border bg-surface px-3 text-xs tabular-nums text-ink focus:border-brand"
        />

        <button
          type="submit"
          disabled={isPending || items.length === 0}
          className="min-h-10 cursor-pointer rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Menyimpan..." : "+ Tambah Barang"}
        </button>
      </div>
    </form>
  );
}

const EXPENSE_CATEGORIES = [
  "Gaji Karyawan",
  "Transportasi",
  "Konsumsi",
  "Sewa Alat",
  "Operasional Lainnya",
];

const INCOME_CATEGORIES = [
  "DP / Uang Muka",
  "Termin Pembayaran",
  "Pelunasan Event",
  "Uang Masuk Lainnya",
];

export function AddEventTransactionForm({ eventId }: { eventId: string }) {
  const [trxType, setTrxType] = useState<"masuk" | "keluar">("keluar");
  const [state, formAction, isPending] = useActionState(
    addEventTransactionAction,
    emptyEventState
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state.success]);

  const categories =
    trxType === "masuk" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <form
      ref={formRef}
      action={formAction}
      suppressHydrationWarning
      className="space-y-3 rounded-xl border border-border bg-bg/50 p-4"
    >
      <input
        type="hidden"
        name="event_id"
        value={eventId}
        suppressHydrationWarning
      />
      <input
        type="hidden"
        name="type"
        value={trxType}
        suppressHydrationWarning
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
          Catat Keuangan Event
        </p>
        <div className="inline-flex rounded-xl border border-border bg-surface p-1">
          <button
            type="button"
            onClick={() => setTrxType("masuk")}
            className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
              trxType === "masuk"
                ? "bg-success-bg text-success-ink"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            + Uang Masuk
          </button>
          <button
            type="button"
            onClick={() => setTrxType("keluar")}
            className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
              trxType === "keluar"
                ? "bg-danger-bg text-danger-ink"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            &minus; Pengeluaran
          </button>
        </div>
      </div>

      {state.error && (
        <p role="alert" className="text-xs font-medium text-danger-ink">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="text-xs font-medium text-success-ink">
          {state.success}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-[170px_1fr_160px_140px_auto]">
        <select
          name="category"
          required
          key={trxType}
          defaultValue={categories[0]}
          suppressHydrationWarning
          className="min-h-10 rounded-xl border border-border bg-surface px-3 text-xs text-ink focus:border-brand"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <input
          name="description"
          type="text"
          required
          suppressHydrationWarning
          placeholder={
            trxType === "masuk"
              ? "Contoh: Pelunasan invoice klien"
              : "Contoh: Gaji 3 kru / Transportasi mobil box"
          }
          className="min-h-10 rounded-xl border border-border bg-surface px-3 text-xs text-ink placeholder:text-ink-muted/70 focus:border-brand"
        />

        <input
          name="amount"
          type="text"
          inputMode="numeric"
          required
          suppressHydrationWarning
          placeholder="Nominal (Rp)"
          className="min-h-10 rounded-xl border border-border bg-surface px-3 text-xs tabular-nums text-ink placeholder:text-ink-muted/70 focus:border-brand"
        />

        <input
          name="transaction_date"
          type="date"
          suppressHydrationWarning
          defaultValue={new Date().toISOString().slice(0, 10)}
          className="min-h-10 rounded-xl border border-border bg-surface px-3 text-xs tabular-nums text-ink focus:border-brand"
        />

        <button
          type="submit"
          disabled={isPending}
          className="min-h-10 cursor-pointer rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Menyimpan..." : "Simpan"}
        </button>
      </div>
    </form>
  );
}
