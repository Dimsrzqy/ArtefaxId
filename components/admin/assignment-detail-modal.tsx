"use client";

import Link from "next/link";
import { useActionState, useCallback, useEffect, useState } from "react";
import {
  addEventExternalItemAction,
  removeEventAssignmentAction,
  removeEventExternalItemAction,
  removeEventLoanAction,
  type EventActionState,
} from "@/app/actions/events";
import { createLoanAction, type LoanActionState } from "@/app/actions/loans";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  EventEquipmentChecklist,
  type EventChecklistItem,
} from "@/components/karyawan/event-equipment-checklist";
import {
  buildEventAssignmentWhatsappUrl,
  formatWibTimeRange,
  type WhatsappEquipmentLine,
} from "@/lib/schedule";
import type { AssignableInventoryOption } from "@/components/admin/add-assignment-modal";

export interface AssignmentTeamMember {
  id: string;
  employee_id: string;
  full_name: string;
  whatsapp_number: string;
  is_pic: boolean;
  duty: string;
}

export interface AssignmentInventoryEquipment {
  loan_id: string;
  item_id?: string;
  code: string;
  name: string;
  qty: number;
  ready?: boolean;
  returned: boolean;
  return_condition?: "baik" | "rusak" | null;
}

export interface AssignmentExternalEquipment {
  id: string;
  name: string;
  qty: number;
  note: string | null;
  ready?: boolean;
  returned?: boolean;
  return_condition?: "baik" | "rusak" | null;
}

export interface EventAssignmentDetailData {
  event: {
    id: string;
    title: string;
    locationName: string;
    sharelocUrl: string | null;
    startsAt: string;
    endsAt: string;
    notes: string | null;
    status: "terjadwal" | "berlangsung" | "selesai" | "dibatalkan";
    clientName: string | null;
    clientContact: string | null;
  };
  teamMembers: AssignmentTeamMember[];
  inventoryEquipment: AssignmentInventoryEquipment[];
  externalEquipment: AssignmentExternalEquipment[];
  availableInventory?: AssignableInventoryOption[];
}

const emptyLoanState: LoanActionState = {};
const emptyEventState: EventActionState = {};

function AssignmentDetailDialog({
  detail,
  onClose,
}: {
  detail: EventAssignmentDetailData;
  onClose: () => void;
}) {
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [showAddEquip, setShowAddEquip] = useState(false);
  const [equipTab, setEquipTab] = useState<"inventori" | "luar">("inventori");

  const [loanState, loanFormAction, isLoanPending] = useActionState(
    createLoanAction,
    emptyLoanState
  );
  const [extState, extFormAction, isExtPending] = useActionState(
    addEventExternalItemAction,
    emptyEventState
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (confirmRemoveId) {
          setConfirmRemoveId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, confirmRemoveId]);

  const { event, teamMembers, inventoryEquipment, externalEquipment } = detail;
  const availableInventory = detail.availableInventory ?? [];
  const picMember = teamMembers.find((m) => m.is_pic) ?? teamMembers[0];

  const statusTone =
    event.status === "selesai" || event.status === "berlangsung"
      ? "success"
      : event.status === "dibatalkan"
        ? "danger"
        : "warning";

  const combinedWhatsappEquipment: WhatsappEquipmentLine[] = [
    ...inventoryEquipment.map((item) => ({
      name: item.name,
      qty: item.qty,
      note: null,
    })),
    ...externalEquipment.map((item) => ({
      name: item.name,
      qty: item.qty,
      note: item.note,
    })),
  ];

  const waShareUrl = buildEventAssignmentWhatsappUrl({
    title: event.title,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    locationName: event.locationName,
    sharelocUrl: event.sharelocUrl,
    clientName: event.clientName,
    notes: event.notes,
    teamMembers,
    equipmentItems: combinedWhatsappEquipment,
  });

  const totalEquipmentCount =
    inventoryEquipment.length + externalEquipment.length;

  const checklistItems: EventChecklistItem[] = [
    ...inventoryEquipment.map((item) => ({
      targetType: "loan" as const,
      targetId: item.loan_id,
      itemId: item.item_id,
      code: item.code,
      name: item.name,
      qty: item.qty,
      note: null,
      ready: Boolean(item.ready),
      returned: item.returned,
      returnCondition: item.return_condition ?? null,
    })),
    ...externalEquipment.map((item) => ({
      targetType: "external" as const,
      targetId: item.id,
      code: null,
      name: item.name,
      qty: item.qty,
      note: item.note,
      ready: Boolean(item.ready),
      returned: Boolean(item.returned),
      returnCondition: item.return_condition ?? null,
    })),
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Tutup popup detail penugasan"
        onClick={onClose}
        className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`event-assignment-detail-title-${event.id}`}
        className="relative z-10 flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-surface text-left shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2
              id={`event-assignment-detail-title-${event.id}`}
              className="text-base font-bold text-ink"
            >
              Detail Penugasan &amp; Alat Event
            </h2>
            <p className="text-xs text-ink-muted">
              Informasi acara, lokasi, karyawan bertugas, dan daftar alat yang
              dibawa.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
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

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <div className="space-y-3 rounded-xl border border-border bg-bg/50 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Nama Event
                </p>
                <p className="mt-0.5 text-base font-bold text-ink">
                  {event.title}
                </p>
              </div>
              <StatusBadge tone={statusTone}>{event.status}</StatusBadge>
            </div>

            <dl className="grid grid-cols-1 gap-2.5 border-t border-border pt-3 text-xs">
              <div>
                <dt className="font-semibold text-ink">Jadwal (WIB)</dt>
                <dd className="mt-0.5 tabular-nums text-ink-muted">
                  {formatWibTimeRange(event.startsAt, event.endsAt)}
                </dd>
              </div>

              <div>
                <dt className="font-semibold text-ink">Lokasi</dt>
                <dd className="mt-0.5 flex flex-wrap items-center gap-2 text-ink-muted">
                  <span>{event.locationName}</span>
                  {event.sharelocUrl && (
                    <a
                      href={event.sharelocUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-brand hover:text-brand-hover"
                    >
                      Buka Lokasi &nearr;
                    </a>
                  )}
                </dd>
              </div>

              {event.clientName && (
                <div>
                  <dt className="font-semibold text-ink">Klien</dt>
                  <dd className="mt-0.5 text-ink-muted">
                    {event.clientName}
                    {event.clientContact ? ` (${event.clientContact})` : ""}
                  </dd>
                </div>
              )}

              {event.notes && (
                <div>
                  <dt className="font-semibold text-ink">Catatan Event</dt>
                  <dd className="mt-0.5 whitespace-pre-line text-ink-muted">
                    {event.notes}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-ink">
              Karyawan Bertugas ({teamMembers.length} orang)
            </p>
            {teamMembers.length === 0 ? (
              <p className="rounded-xl border border-border bg-bg/40 px-3.5 py-2.5 text-xs text-ink-muted">
                Belum ada karyawan ditugaskan.
              </p>
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
                {teamMembers.map((member) => {
                  const isConfirming = confirmRemoveId === member.id;
                  return (
                    <li
                      key={member.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate font-semibold text-ink">
                            {member.full_name}
                          </p>
                          {member.is_pic ? (
                            <StatusBadge tone="success">PIC Barang</StatusBadge>
                          ) : (
                            <span className="rounded-full border border-border bg-bg px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                              {member.duty}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 tabular-nums text-[11px] text-ink-muted">
                          WA: {member.whatsapp_number}
                        </p>
                      </div>

                      {isConfirming ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(null)}
                            className="min-h-8 cursor-pointer rounded-lg border border-border bg-surface px-2.5 text-[11px] font-medium text-ink hover:bg-surface-muted"
                          >
                            Batal
                          </button>
                          <form
                            action={async (fd) => {
                              await removeEventAssignmentAction(fd);
                              setConfirmRemoveId(null);
                            }}
                          >
                            <input
                              type="hidden"
                              name="assignment_id"
                              value={member.id}
                            />
                            <input
                              type="hidden"
                              name="event_id"
                              value={event.id}
                            />
                            <button
                              type="submit"
                              className="min-h-8 cursor-pointer rounded-lg bg-danger-ink px-2.5 text-[11px] font-semibold text-white hover:bg-danger-ink/90"
                            >
                              Hapus
                            </button>
                          </form>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(member.id)}
                          aria-label={`Keluarkan ${member.full_name} dari penugasan`}
                          title="Hapus dari tim"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-danger-ink/25 bg-surface text-danger-ink transition-colors hover:bg-danger-bg/60"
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
                            <path d="M3 6h18" />
                            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                          </svg>
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-ink">
                Alat yang Dibawa ({totalEquipmentCount} item)
              </p>
              {event.status !== "dibatalkan" && event.status !== "selesai" && (
                <button
                  type="button"
                  onClick={() => setShowAddEquip((prev) => !prev)}
                  className="cursor-pointer text-xs font-semibold text-brand hover:text-brand-hover"
                >
                  {showAddEquip ? "Tutup Form Alat" : "+ Tambah Alat"}
                </button>
              )}
            </div>

            {showAddEquip && (
              <div className="space-y-3 rounded-xl border border-border bg-bg/50 p-3.5">
                <div className="inline-flex rounded-xl border border-border bg-surface p-1">
                  <button
                    type="button"
                    onClick={() => setEquipTab("inventori")}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      equipTab === "inventori"
                        ? "bg-[#D3EEF9] text-brand"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    Dari Inventori
                  </button>
                  <button
                    type="button"
                    onClick={() => setEquipTab("luar")}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      equipTab === "luar"
                        ? "bg-[#D3EEF9] text-brand"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    Luar Inventori
                  </button>
                </div>

                {equipTab === "inventori" ? (
                  <form action={loanFormAction} className="space-y-2">
                    <input type="hidden" name="event_id" value={event.id} />
                    {picMember && (
                      <input
                        type="hidden"
                        name="employee_id"
                        value={picMember.employee_id}
                      />
                    )}
                    {loanState.error && (
                      <p className="text-xs font-medium text-danger-ink">
                        {loanState.error}
                      </p>
                    )}
                    {loanState.success && (
                      <p className="text-xs font-medium text-success-ink">
                        {loanState.success}
                      </p>
                    )}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_76px_auto]">
                      <select
                        name="item_id"
                        required
                        defaultValue=""
                        aria-label="Pilih barang inventori"
                        className="min-h-9 cursor-pointer rounded-lg border border-border bg-surface px-2.5 text-xs text-ink focus:border-brand"
                      >
                        <option value="" disabled>
                          Pilih barang inventori...
                        </option>
                        {availableInventory.map((item) => (
                          <option
                            key={item.id}
                            value={item.id}
                            disabled={item.available <= 0}
                          >
                            {item.code} - {item.name} (Tersedia:{" "}
                            {item.available})
                          </option>
                        ))}
                      </select>
                      <input
                        name="qty"
                        type="number"
                        min={1}
                        defaultValue={1}
                        required
                        aria-label="Jumlah"
                        className="min-h-9 rounded-lg border border-border bg-surface px-2.5 text-xs tabular-nums text-ink focus:border-brand"
                      />
                      <button
                        type="submit"
                        disabled={isLoanPending}
                        className="min-h-9 cursor-pointer rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
                      >
                        {isLoanPending ? "..." : "Simpan"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <form action={extFormAction} className="space-y-2">
                    <input type="hidden" name="event_id" value={event.id} />
                    {extState.error && (
                      <p className="text-xs font-medium text-danger-ink">
                        {extState.error}
                      </p>
                    )}
                    {extState.success && (
                      <p className="text-xs font-medium text-success-ink">
                        {extState.success}
                      </p>
                    )}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1.15fr_68px_1fr_auto]">
                      <input
                        name="name"
                        type="text"
                        required
                        placeholder="Nama barang (mis. Kamera NX200)"
                        className="min-h-9 rounded-lg border border-border bg-surface px-2.5 text-xs text-ink placeholder:text-ink-muted/70 focus:border-brand"
                      />
                      <input
                        name="qty"
                        type="number"
                        min={1}
                        defaultValue={1}
                        required
                        aria-label="Jumlah"
                        className="min-h-9 rounded-lg border border-border bg-surface px-2.5 text-xs tabular-nums text-ink focus:border-brand"
                      />
                      <input
                        name="note"
                        type="text"
                        placeholder="Keterangan (mis. Swara)"
                        className="min-h-9 rounded-lg border border-border bg-surface px-2.5 text-xs text-ink placeholder:text-ink-muted/70 focus:border-brand"
                      />
                      <button
                        type="submit"
                        disabled={isExtPending}
                        className="min-h-9 cursor-pointer rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
                      >
                        {isExtPending ? "..." : "Simpan"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {totalEquipmentCount === 0 ? (
              <p className="rounded-xl border border-border bg-bg/40 px-3.5 py-2.5 text-xs text-ink-muted">
                Belum ada alat yang dicatat untuk event ini.
              </p>
            ) : (
              <div className="space-y-3">
                <EventEquipmentChecklist
                  eventId={event.id}
                  eventStatus={event.status}
                  items={checklistItems}
                  canCheck={false}
                  showReturnControls={false}
                />

                <details className="rounded-xl border border-border bg-bg/40 px-3.5 py-2 text-xs">
                  <summary className="cursor-pointer font-semibold text-ink-muted hover:text-ink">
                    Kelola / Hapus Alat dari Daftar
                  </summary>
                  <ul className="mt-2 divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
                    {inventoryEquipment.map((item) => (
                      <li
                        key={item.loan_id}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="mr-1.5 rounded border border-border bg-bg px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-brand">
                            {item.code}
                          </span>
                          <span className="font-semibold text-ink">
                            {item.name}
                          </span>{" "}
                          <span className="font-semibold tabular-nums text-brand">
                            &times;{item.qty}
                          </span>
                        </div>
                        {!item.returned && (
                          <form action={removeEventLoanAction}>
                            <input
                              type="hidden"
                              name="loan_id"
                              value={item.loan_id}
                            />
                            <input
                              type="hidden"
                              name="event_id"
                              value={event.id}
                            />
                            <button
                              type="submit"
                              aria-label={`Hapus alat ${item.name}`}
                              title="Hapus dari daftar alat"
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-danger-ink/25 bg-surface text-danger-ink transition-colors hover:bg-danger-bg/60"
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
                                <path d="M3 6h18" />
                                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                              </svg>
                            </button>
                          </form>
                        )}
                      </li>
                    ))}

                    {externalEquipment.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-ink">
                            {item.name}
                          </span>{" "}
                          <span className="font-semibold tabular-nums text-brand">
                            &times;{item.qty}
                          </span>
                          {item.note && (
                            <span className="ml-1.5 font-medium text-ink-muted">
                              &bull; {item.note}
                            </span>
                          )}
                        </div>
                        <form action={removeEventExternalItemAction}>
                          <input
                            type="hidden"
                            name="external_item_id"
                            value={item.id}
                          />
                          <input
                            type="hidden"
                            name="event_id"
                            value={event.id}
                          />
                          <button
                            type="submit"
                            aria-label={`Hapus barang ${item.name}`}
                            title="Hapus dari daftar alat"
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-danger-ink/25 bg-surface text-danger-ink transition-colors hover:bg-danger-bg/60"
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
                              <path d="M3 6h18" />
                              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                            </svg>
                          </button>
                        </form>
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-6 py-4">
          <Link
            href={`/admin/event/${event.id}`}
            onClick={onClose}
            className="text-xs font-semibold text-brand hover:text-brand-hover"
          >
            Buka Halaman Event &rarr;
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={waShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-success-ink px-3.5 text-xs font-semibold text-white transition-colors hover:bg-success-ink/90"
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
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
              <span>Kirim ke WA</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="min-h-10 cursor-pointer rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AssignmentDetailModal({
  detail,
}: {
  detail: EventAssignmentDetailData;
}) {
  const [open, setOpen] = useState(false);
  const handleClose = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Lihat detail penugasan event ${detail.event.title}`}
        title="Lihat Detail Penugasan"
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-brand/25 bg-brand/8 text-brand transition-colors duration-150 hover:bg-brand/15"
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
          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </button>

      {open && (
        <AssignmentDetailDialog detail={detail} onClose={handleClose} />
      )}
    </>
  );
}
