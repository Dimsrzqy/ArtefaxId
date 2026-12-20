"use client";

import { useCallback, useEffect, useState } from "react";
import {
  EventEquipmentChecklist,
  type EventChecklistItem,
} from "@/components/karyawan/event-equipment-checklist";
import { StatusBadge } from "@/components/ui/status-badge";

export function EventEquipmentSummary({
  eventStatus,
  items,
}: {
  eventStatus: "terjadwal" | "berlangsung" | "selesai" | "dibatalkan";
  items: EventChecklistItem[];
}) {
  if (items.length === 0) {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-border bg-bg/50 px-3.5 py-3 text-xs text-ink-muted">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0 text-ink-muted"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
          <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
        </svg>
        <span>Belum ada alat yang dilist untuk event ini.</span>
      </div>
    );
  }

  const totalCount = items.length;
  const readyCount = items.filter((i) => i.ready || i.returned).length;
  const returnedCount = items.filter((i) => i.returned).length;
  const unreturnedCount = totalCount - returnedCount;
  const needsReturnAttention =
    eventStatus === "selesai" && unreturnedCount > 0;
  const progressPercent = Math.round((readyCount / totalCount) * 100);
  const returnPercent = Math.round((returnedCount / totalCount) * 100);
  const activePercent = returnedCount > 0 ? returnPercent : progressPercent;

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-bg/50 p-3.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-brand/10 text-brand">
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
              <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
              <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
            </svg>
          </span>
          <p className="font-semibold text-ink">
            Alat Event{" "}
            <span className="font-medium tabular-nums text-ink-muted">
              ({totalCount})
            </span>
          </p>
        </div>

        {needsReturnAttention ? (
          <StatusBadge tone="danger">
            Belum kembali ({unreturnedCount})
          </StatusBadge>
        ) : returnedCount === totalCount ? (
          <StatusBadge tone="success">Semua Kembali</StatusBadge>
        ) : readyCount === totalCount ? (
          <StatusBadge tone="success">Siap Dibawa</StatusBadge>
        ) : (
          <StatusBadge tone="warning">
            {readyCount}/{totalCount} Siap
          </StatusBadge>
        )}
      </div>

      <div
        className="h-2 w-full overflow-hidden rounded-full bg-border/80"
        aria-hidden="true"
      >
        <div
          className={`h-full rounded-full transition-all duration-150 ${
            returnedCount === totalCount
              ? "bg-success-ink"
              : needsReturnAttention
                ? "bg-danger-ink"
                : "bg-accent"
          }`}
          style={{ width: `${activePercent}%` }}
        />
      </div>

      <div className="flex items-center justify-between text-[11px] tabular-nums text-ink-muted">
        <span>
          Siap dibawa:{" "}
          <strong className="font-semibold text-ink">
            {readyCount}/{totalCount}
          </strong>
        </span>
        <span>
          Kembali:{" "}
          <strong className="font-semibold text-ink">
            {returnedCount}/{totalCount}
          </strong>
        </span>
      </div>
    </div>
  );
}

export function EventEquipmentModal({
  eventId,
  eventTitle,
  eventStatus,
  items,
  canCheck,
  showReturnControls,
  buttonLabel,
  extraFooterAction,
  triggerVariant = "button",
}: {
  eventId: string;
  eventTitle: string;
  eventStatus: "terjadwal" | "berlangsung" | "selesai" | "dibatalkan";
  items: EventChecklistItem[];
  canCheck: boolean;
  showReturnControls: boolean;
  buttonLabel?: string;
  extraFooterAction?: React.ReactNode;
  triggerVariant?: "button" | "icon";
}) {
  const [open, setOpen] = useState(false);
  const handleClose = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, handleClose]);

  const resolvedLabel =
    buttonLabel ??
    (canCheck ? "Detail & Checklist Barang" : "Detail Barang Event");

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={triggerVariant === "icon" ? `${resolvedLabel} ${eventTitle}` : undefined}
        title={triggerVariant === "icon" ? resolvedLabel : undefined}
        className={
          triggerVariant === "icon"
            ? "inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-brand/25 bg-brand/8 text-brand transition-colors duration-150 hover:bg-brand/15"
            : "flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-brand/25 bg-brand/8 px-3.5 text-sm font-semibold text-brand transition-colors hover:bg-brand/15"
        }
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        {triggerVariant !== "icon" && <span>{resolvedLabel}</span>}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
          <button
            type="button"
            aria-label="Tutup detail alat event"
            onClick={handleClose}
            className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`event-equip-modal-title-${eventId}`}
            className="relative z-10 flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-border bg-surface shadow-xl sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div className="min-w-0">
                <h2
                  id={`event-equip-modal-title-${eventId}`}
                  className="text-base font-bold text-ink"
                >
                  {canCheck ? "Checklist Barang Event" : "Detail Barang Event"}
                </h2>
                <p className="mt-0.5 truncate text-xs text-ink-muted">
                  {eventTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Tutup"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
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

            <div className="flex-1 overflow-y-auto px-5 py-4">
              <EventEquipmentChecklist
                eventId={eventId}
                eventStatus={eventStatus}
                items={items}
                canCheck={canCheck}
                showReturnControls={showReturnControls}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3.5">
              <div className="min-w-0 flex-1 sm:flex-none">
                {extraFooterAction}
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-10 cursor-pointer rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
