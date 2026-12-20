"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  addEventTransactionAction,
  type EventActionState,
} from "@/app/actions/events";

const initialState: EventActionState = {};

function formatRupiahDigits(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  if (!digits) return "";
  return new Intl.NumberFormat("id-ID").format(Number(digits));
}

function PelunasanDialog({
  eventId,
  eventTitle,
  sourceDescription,
  dpAmountFormatted,
  onClose,
}: {
  eventId: string;
  eventTitle?: string | null;
  sourceDescription: string;
  dpAmountFormatted: string;
  onClose: () => void;
}) {
  const [amountInput, setAmountInput] = useState("");
  const [state, formAction, isPending] = useActionState(
    addEventTransactionAction,
    initialState
  );
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!state.success) return;
    router.refresh();
    const timer = window.setTimeout(onClose, 450);
    return () => window.clearTimeout(timer);
  }, [state.success, router, onClose]);

  const defaultDesc = eventTitle
    ? `Pelunasan event ${eventTitle}`
    : `Pelunasan - ${sourceDescription}`;
  const todayWib = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Asia/Jakarta",
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Tutup modal pelunasan"
        onClick={onClose}
        className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Catat Pelunasan Event"
        className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-surface text-left shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-ink">Catat Pelunasan</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              DP sebelumnya: {dpAmountFormatted}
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

        <form action={formAction} className="space-y-3.5 px-5 py-4">
          <input type="hidden" name="event_id" value={eventId} />
          <input type="hidden" name="type" value="masuk" />
          <input type="hidden" name="category" value="Pelunasan Event" />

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

          <div className="space-y-1.5">
            <label
              htmlFor={`pelunasan-amount-${eventId}`}
              className="block text-xs font-semibold text-ink"
            >
              Nominal Pelunasan (Rp) <span className="text-danger-ink">*</span>
            </label>
            <input
              id={`pelunasan-amount-${eventId}`}
              name="amount"
              type="text"
              inputMode="numeric"
              required
              value={amountInput}
              onChange={(e) =>
                setAmountInput(formatRupiahDigits(e.target.value))
              }
              placeholder="Contoh: 1.500.000"
              className="min-h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm font-semibold tabular-nums text-ink placeholder:font-normal placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`pelunasan-date-${eventId}`}
              className="block text-xs font-semibold text-ink"
            >
              Tanggal Pelunasan
            </label>
            <input
              id={`pelunasan-date-${eventId}`}
              name="transaction_date"
              type="date"
              required
              defaultValue={todayWib}
              className="min-h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`pelunasan-desc-${eventId}`}
              className="block text-xs font-semibold text-ink"
            >
              Deskripsi
            </label>
            <input
              id={`pelunasan-desc-${eventId}`}
              name="description"
              type="text"
              required
              defaultValue={defaultDesc}
              className="min-h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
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
              {isPending ? "Menyimpan..." : "Simpan Pelunasan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function PelunasanModal({
  eventId,
  eventTitle,
  sourceDescription,
  dpAmountFormatted,
}: {
  eventId: string;
  eventTitle?: string | null;
  sourceDescription: string;
  dpAmountFormatted: string;
}) {
  const [open, setOpen] = useState(false);
  const handleClose = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-8 cursor-pointer items-center rounded-lg bg-accent px-2.5 text-[11px] font-semibold text-accent-ink shadow-xs transition-colors hover:bg-accent-hover"
      >
        Pelunasan
      </button>

      {open && (
        <PelunasanDialog
          eventId={eventId}
          eventTitle={eventTitle}
          sourceDescription={sourceDescription}
          dpAmountFormatted={dpAmountFormatted}
          onClose={handleClose}
        />
      )}
    </>
  );
}
