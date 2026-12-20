"use client";

import {
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  addEventAssignmentAction,
  type EventActionState,
} from "@/app/actions/events";
import {
  findConflictingEvent,
  formatWibClockRange,
  formatWibTimeRange,
  isEventFinished,
  isSameWibDate,
  type ScheduledEventWindow,
} from "@/lib/schedule";

export interface AssignableEventOption extends ScheduledEventWindow {
  client_name: string | null;
  current_pic_name: string | null;
}

export interface AssignableEmployeeOption {
  id: string;
  full_name: string;
  whatsapp_number: string;
}

export interface AssignableInventoryOption {
  id: string;
  code: string;
  name: string;
  available: number;
}

export interface ExistingAssignmentSchedule {
  event_id: string;
  employee_id: string;
  event: ScheduledEventWindow;
}

interface StagedInventoryItem {
  item_id: string;
  code: string;
  name: string;
  qty: number;
}

interface StagedExternalItem {
  tempId: string;
  name: string;
  qty: number;
  note: string;
}

const initialState: EventActionState = {};

function AddAssignmentDialog({
  events,
  employees,
  existingAssignments,
  inventoryItems,
  defaultEventId,
  onClose,
}: {
  events: AssignableEventOption[];
  employees: AssignableEmployeeOption[];
  existingAssignments: ExistingAssignmentSchedule[];
  inventoryItems: AssignableInventoryOption[];
  defaultEventId: string;
  onClose: () => void;
}) {
  const [selectedEventId, setSelectedEventId] = useState(
    defaultEventId || events[0]?.id || ""
  );
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [picEmployeeId, setPicEmployeeId] = useState<string>("");

  const [equipTab, setEquipTab] = useState<"inventori" | "luar">("inventori");
  const [stagedInventory, setStagedInventory] = useState<StagedInventoryItem[]>(
    []
  );
  const [pickedInvId, setPickedInvId] = useState<string>("");
  const [pickedInvQty, setPickedInvQty] = useState<number>(1);

  const [stagedExternal, setStagedExternal] = useState<StagedExternalItem[]>(
    []
  );
  const [extName, setExtName] = useState<string>("");
  const [extQty, setExtQty] = useState<number>(1);
  const [extNote, setExtNote] = useState<string>("");

  const [state, formAction, isPending] = useActionState(
    addEventAssignmentAction,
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

  const selectedEvent = useMemo(
    () => events.find((ev) => ev.id === selectedEventId) ?? null,
    [events, selectedEventId]
  );

  const employeeStatuses = useMemo(() => {
    const map = new Map<
      string,
      {
        alreadyAssigned: boolean;
        conflict: ScheduledEventWindow | null;
        sameDayOther: ScheduledEventWindow | null;
      }
    >();

    if (!selectedEvent) return map;

    const byEmployee = new Map<string, ExistingAssignmentSchedule[]>();
    for (const row of existingAssignments) {
      const list = byEmployee.get(row.employee_id) ?? [];
      list.push(row);
      byEmployee.set(row.employee_id, list);
    }

    for (const emp of employees) {
      const rows = byEmployee.get(emp.id) ?? [];
      const alreadyAssigned = rows.some((r) => r.event_id === selectedEvent.id);
      const otherEvents = rows
        .filter((r) => r.event_id !== selectedEvent.id)
        .map((r) => r.event);
      const conflict = findConflictingEvent(selectedEvent, otherEvents);
      const sameDayOther = !conflict
        ? (otherEvents.find(
            (ev) =>
              ev.status !== "dibatalkan" &&
              !isEventFinished(ev) &&
              isSameWibDate(selectedEvent.starts_at, ev.starts_at)
          ) ?? null)
        : null;

      map.set(emp.id, { alreadyAssigned, conflict, sameDayOther });
    }

    return map;
  }, [selectedEvent, employees, existingAssignments]);

  const availableEmployeeIds = useMemo(
    () =>
      employees
        .filter((emp) => {
          const st = employeeStatuses.get(emp.id);
          return !st?.alreadyAssigned && !st?.conflict;
        })
        .map((emp) => emp.id),
    [employees, employeeStatuses]
  );

  const selectedEmployees = useMemo(
    () => employees.filter((emp) => selectedEmployeeIds.includes(emp.id)),
    [employees, selectedEmployeeIds]
  );

  const stagedQtyByItemId = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of stagedInventory) {
      map.set(row.item_id, (map.get(row.item_id) ?? 0) + row.qty);
    }
    return map;
  }, [stagedInventory]);

  const inventoryWithRemaining = useMemo(
    () =>
      inventoryItems.map((item) => ({
        ...item,
        remaining: Math.max(
          item.available - (stagedQtyByItemId.get(item.id) ?? 0),
          0
        ),
      })),
    [inventoryItems, stagedQtyByItemId]
  );

  const selectedInvOption = useMemo(
    () => inventoryWithRemaining.find((i) => i.id === pickedInvId) ?? null,
    [inventoryWithRemaining, pickedInvId]
  );

  const handleEventChange = (nextEventId: string) => {
    setSelectedEventId(nextEventId);
    setSelectedEmployeeIds([]);
    setPicEmployeeId("");
  };

  const toggleEmployee = (employeeId: string) => {
    setSelectedEmployeeIds((prev) => {
      const exists = prev.includes(employeeId);
      const next = exists
        ? prev.filter((id) => id !== employeeId)
        : [...prev, employeeId];

      if (exists && picEmployeeId === employeeId) {
        setPicEmployeeId(
          !selectedEvent?.current_pic_name && next.length > 0 ? next[0] : ""
        );
      } else if (
        !exists &&
        prev.length === 0 &&
        !selectedEvent?.current_pic_name
      ) {
        setPicEmployeeId(employeeId);
      }

      return next;
    });
  };

  const handleSelectAllAvailable = () => {
    if (selectedEmployeeIds.length === availableEmployeeIds.length) {
      setSelectedEmployeeIds([]);
      setPicEmployeeId("");
      return;
    }
    setSelectedEmployeeIds(availableEmployeeIds);
    if (
      !picEmployeeId &&
      !selectedEvent?.current_pic_name &&
      availableEmployeeIds.length > 0
    ) {
      setPicEmployeeId(availableEmployeeIds[0]);
    }
  };

  const handleAddInventoryItem = () => {
    if (!selectedInvOption || selectedInvOption.remaining <= 0) return;
    const safeQty = Math.min(
      Math.max(Math.floor(pickedInvQty) || 1, 1),
      selectedInvOption.remaining
    );

    setStagedInventory((prev) => {
      const existing = prev.find((i) => i.item_id === selectedInvOption.id);
      if (existing) {
        return prev.map((i) =>
          i.item_id === selectedInvOption.id ? { ...i, qty: i.qty + safeQty } : i
        );
      }
      return [
        ...prev,
        {
          item_id: selectedInvOption.id,
          code: selectedInvOption.code,
          name: selectedInvOption.name,
          qty: safeQty,
        },
      ];
    });

    setPickedInvId("");
    setPickedInvQty(1);
  };

  const handleRemoveInventoryItem = (itemId: string) => {
    setStagedInventory((prev) => prev.filter((i) => i.item_id !== itemId));
  };

  const handleAddExternalItem = () => {
    const cleanName = extName.trim();
    if (!cleanName) return;
    const safeQty = Math.max(Math.floor(extQty) || 1, 1);
    const cleanNote = extNote.trim();

    setStagedExternal((prev) => [
      ...prev,
      {
        tempId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: cleanName,
        qty: safeQty,
        note: cleanNote,
      },
    ]);

    setExtName("");
    setExtQty(1);
    setExtNote("");
  };

  const handleRemoveExternalItem = (tempId: string) => {
    setStagedExternal((prev) => prev.filter((i) => i.tempId !== tempId));
  };

  const effectiveInventoryPayload = useMemo(() => {
    const list = stagedInventory.map((i) => ({
      item_id: i.item_id,
      qty: i.qty,
    }));
    if (selectedInvOption && selectedInvOption.remaining > 0) {
      const safeQty = Math.min(
        Math.max(Math.floor(pickedInvQty) || 1, 1),
        selectedInvOption.remaining
      );
      const found = list.find((i) => i.item_id === selectedInvOption.id);
      if (found) {
        found.qty += safeQty;
      } else {
        list.push({ item_id: selectedInvOption.id, qty: safeQty });
      }
    }
    return list;
  }, [stagedInventory, selectedInvOption, pickedInvQty]);

  const effectiveExternalPayload = useMemo(() => {
    const list = stagedExternal.map((i) => ({
      name: i.name,
      qty: i.qty,
      note: i.note,
    }));
    if (extName.trim()) {
      list.push({
        name: extName.trim(),
        qty: Math.max(Math.floor(extQty) || 1, 1),
        note: extNote.trim(),
      });
    }
    return list;
  }, [stagedExternal, extName, extQty, extNote]);

  const totalActionItems =
    selectedEmployeeIds.length +
    effectiveInventoryPayload.length +
    effectiveExternalPayload.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Tutup modal tambah penugasan"
        onClick={onClose}
        className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-assignment-title"
        className="relative z-10 flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2
              id="add-assignment-title"
              className="text-base font-bold text-ink"
            >
              Tambah Penugasan &amp; Alat Event
            </h2>
            <p className="text-xs text-ink-muted">
              Pilih tim karyawan (1 PIC Barang) serta daftar alat yang akan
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

        <form
          action={formAction}
          className="flex-1 space-y-4 overflow-y-auto px-6 py-5"
        >
          <input
            type="hidden"
            name="inventory_items_json"
            value={JSON.stringify(effectiveInventoryPayload)}
          />
          <input
            type="hidden"
            name="external_items_json"
            value={JSON.stringify(effectiveExternalPayload)}
          />

          {state.error && (
            <div
              role="alert"
              className="rounded-xl border border-danger-ink/25 bg-danger-bg px-4 py-3 text-xs font-medium text-danger-ink"
            >
              {state.error}
            </div>
          )}

          {state.success && (
            <div
              role="status"
              className="rounded-xl border border-success-ink/25 bg-success-bg px-4 py-3 text-xs font-medium text-success-ink"
            >
              {state.success}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="assignment-event-id"
              className="block text-xs font-semibold text-ink"
            >
              Pilih Event <span className="text-danger-ink">*</span>
            </label>
            <select
              id="assignment-event-id"
              name="event_id"
              required
              value={selectedEventId}
              onChange={(e) => handleEventChange(e.target.value)}
              className="min-h-11 w-full cursor-pointer rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
            >
              <option value="" disabled>
                Pilih event...
              </option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({formatWibTimeRange(ev.starts_at, ev.ends_at)})
                </option>
              ))}
            </select>
          </div>

          {selectedEvent && (
            <div className="rounded-xl border border-border bg-bg/60 px-4 py-3 text-xs">
              <p className="font-semibold text-ink">{selectedEvent.title}</p>
              <p className="mt-0.5 tabular-nums text-ink-muted">
                {formatWibTimeRange(
                  selectedEvent.starts_at,
                  selectedEvent.ends_at
                )}
              </p>
              <p className="mt-0.5 text-ink-muted">
                Lokasi: {selectedEvent.location_name}
                {selectedEvent.client_name
                  ? ` • Klien: ${selectedEvent.client_name}`
                  : ""}
              </p>
              {selectedEvent.current_pic_name && (
                <p className="mt-1 font-medium text-success-ink">
                  PIC Barang saat ini: {selectedEvent.current_pic_name}
                </p>
              )}
            </div>
          )}

          <fieldset className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <legend className="text-xs font-semibold text-ink">
                Pilih Karyawan Aktif (Bisa Banyak)
              </legend>
              {availableEmployeeIds.length > 1 && (
                <button
                  type="button"
                  onClick={handleSelectAllAvailable}
                  className="cursor-pointer text-xs font-semibold text-brand hover:text-brand-hover"
                >
                  {selectedEmployeeIds.length === availableEmployeeIds.length
                    ? "Batal Pilih Semua"
                    : `Pilih Semua Tersedia (${availableEmployeeIds.length})`}
                </button>
              )}
            </div>

            <div className="max-h-48 divide-y divide-border overflow-y-auto rounded-xl border border-border bg-bg/40">
              {employees.map((emp) => {
                const status = employeeStatuses.get(emp.id);
                const isBlocked = Boolean(
                  status?.alreadyAssigned || status?.conflict
                );
                const checked = selectedEmployeeIds.includes(emp.id);
                const isSelectedPic = checked && picEmployeeId === emp.id;

                return (
                  <div
                    key={emp.id}
                    className={`flex items-start gap-3 px-3.5 py-2.5 text-xs transition-colors ${
                      isBlocked
                        ? "bg-surface-muted/60 opacity-75"
                        : checked
                          ? "bg-surface"
                          : "hover:bg-surface"
                    }`}
                  >
                    <input
                      id={`assign-emp-${emp.id}`}
                      type="checkbox"
                      name="employee_ids"
                      value={emp.id}
                      disabled={isBlocked || !selectedEvent}
                      checked={checked}
                      onChange={() => toggleEmployee(emp.id)}
                      className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-border accent-brand disabled:cursor-not-allowed"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor={`assign-emp-${emp.id}`}
                          className={`font-semibold text-ink ${
                            isBlocked ? "cursor-not-allowed" : "cursor-pointer"
                          }`}
                        >
                          {emp.full_name}
                        </label>

                        {status?.alreadyAssigned ? (
                          <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                            Sudah di event ini
                          </span>
                        ) : status?.conflict ? (
                          <span className="rounded-full bg-danger-bg px-2 py-0.5 text-[11px] font-semibold text-danger-ink">
                            Bentrok jadwal
                          </span>
                        ) : checked ? (
                          <div className="flex items-center gap-1.5">
                            {isSelectedPic ? (
                              <span className="rounded-full bg-success-bg px-2.5 py-0.5 text-[11px] font-semibold text-success-ink">
                                PIC Barang
                              </span>
                            ) : (
                              <>
                                <span className="rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] font-medium text-ink">
                                  Kru
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setPicEmployeeId(emp.id)}
                                  className="cursor-pointer rounded-lg border border-brand/30 bg-brand/8 px-2 py-0.5 text-[11px] font-semibold text-brand transition-colors hover:bg-brand/15"
                                >
                                  Jadikan PIC
                                </button>
                              </>
                            )}
                          </div>
                        ) : (
                          <span className="rounded-full bg-success-bg px-2 py-0.5 text-[11px] font-semibold text-success-ink">
                            Tersedia
                          </span>
                        )}
                      </div>

                      {status?.conflict && (
                        <p className="text-[11px] tabular-nums text-danger-ink">
                          Bentrok dengan {status.conflict.title} (
                          {status.conflict.location_name},{" "}
                          {formatWibClockRange(
                            status.conflict.starts_at,
                            status.conflict.ends_at
                          )}
                          )
                        </p>
                      )}
                      {!status?.conflict &&
                        !status?.alreadyAssigned &&
                        status?.sameDayOther && (
                          <p className="text-[11px] tabular-nums text-warning-ink">
                            Ada event lain hari ini:{" "}
                            {status.sameDayOther.title} (
                            {formatWibClockRange(
                              status.sameDayOther.starts_at,
                              status.sameDayOther.ends_at
                            )}
                            ) - beda jam, bisa ditugaskan.
                          </p>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          </fieldset>

          {selectedEmployees.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-border bg-bg/60 p-3.5">
              <label
                htmlFor="assignment-pic-id"
                className="block text-xs font-semibold text-ink"
              >
                PIC Barang (Maksimal 1 Orang)
              </label>
              <select
                id="assignment-pic-id"
                name="pic_employee_id"
                value={picEmployeeId}
                onChange={(e) => setPicEmployeeId(e.target.value)}
                className="min-h-10 w-full cursor-pointer rounded-xl border border-border bg-surface px-3 text-xs text-ink focus:border-brand"
              >
                <option value="">
                  {selectedEvent?.current_pic_name
                    ? `Tetap gunakan PIC saat ini (${selectedEvent.current_pic_name}) - semua terpilih jadi Kru`
                    : "Tanpa PIC Barang (semua terpilih jadi Kru)"}
                </option>
                {selectedEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} (PIC Barang)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-3 rounded-xl border border-border bg-bg/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-ink">
                  Daftar Alat yang Akan Dibawa
                </p>
                <p className="text-[11px] text-ink-muted">
                  Pilih dari inventori atau barang luar inventori. Daftar ini
                  otomatis menjadi checklist ready &amp; wajib centang kembali
                  PIC Barang.
                </p>
              </div>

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
            </div>

            {equipTab === "inventori" ? (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_84px_auto]">
                <select
                  aria-label="Pilih barang dari inventori"
                  value={pickedInvId}
                  onChange={(e) => {
                    setPickedInvId(e.target.value);
                    setPickedInvQty(1);
                  }}
                  className="min-h-10 cursor-pointer rounded-xl border border-border bg-surface px-3 text-xs text-ink focus:border-brand"
                >
                  <option value="">Pilih barang inventori...</option>
                  {inventoryWithRemaining.map((item) => (
                    <option
                      key={item.id}
                      value={item.id}
                      disabled={item.remaining <= 0}
                    >
                      {item.code} - {item.name} (Tersedia: {item.remaining})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={selectedInvOption?.remaining ?? 9999}
                  value={pickedInvQty}
                  onChange={(e) =>
                    setPickedInvQty(Math.max(Number(e.target.value) || 1, 1))
                  }
                  aria-label="Jumlah barang inventori"
                  className="min-h-10 rounded-xl border border-border bg-surface px-3 text-xs tabular-nums text-ink focus:border-brand"
                />
                <button
                  type="button"
                  onClick={handleAddInventoryItem}
                  disabled={!selectedInvOption || selectedInvOption.remaining <= 0}
                  className="min-h-10 cursor-pointer rounded-xl border border-brand/30 bg-brand/8 px-3.5 text-xs font-semibold text-brand transition-colors hover:bg-brand/15 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  + Tambah
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1.15fr_74px_1fr_auto]">
                <input
                  type="text"
                  value={extName}
                  onChange={(e) => setExtName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddExternalItem();
                    }
                  }}
                  placeholder="Nama barang (mis. Kamera NX200)"
                  aria-label="Nama barang luar inventori"
                  className="min-h-10 rounded-xl border border-border bg-surface px-3 text-xs text-ink placeholder:text-ink-muted/70 focus:border-brand"
                />
                <input
                  type="number"
                  min={1}
                  value={extQty}
                  onChange={(e) =>
                    setExtQty(Math.max(Number(e.target.value) || 1, 1))
                  }
                  aria-label="Jumlah barang luar inventori"
                  className="min-h-10 rounded-xl border border-border bg-surface px-3 text-xs tabular-nums text-ink focus:border-brand"
                />
                <input
                  type="text"
                  value={extNote}
                  onChange={(e) => setExtNote(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddExternalItem();
                    }
                  }}
                  placeholder="Keterangan (mis. Swara)"
                  aria-label="Keterangan tambahan barang"
                  className="min-h-10 rounded-xl border border-border bg-surface px-3 text-xs text-ink placeholder:text-ink-muted/70 focus:border-brand"
                />
                <button
                  type="button"
                  onClick={handleAddExternalItem}
                  disabled={!extName.trim()}
                  className="min-h-10 cursor-pointer rounded-xl border border-brand/30 bg-brand/8 px-3.5 text-xs font-semibold text-brand transition-colors hover:bg-brand/15 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  + Tambah
                </button>
              </div>
            )}

            {(stagedInventory.length > 0 || stagedExternal.length > 0) && (
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
                {stagedInventory.map((item) => (
                  <li
                    key={item.item_id}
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
                    <button
                      type="button"
                      onClick={() => handleRemoveInventoryItem(item.item_id)}
                      aria-label={`Batal pilih ${item.name}`}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-danger-ink hover:bg-danger-bg/60"
                    >
                      &times;
                    </button>
                  </li>
                ))}
                {stagedExternal.map((item) => (
                  <li
                    key={item.tempId}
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
                        <span className="ml-1.5 text-ink-muted">
                          &bull; {item.note}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveExternalItem(item.tempId)}
                      aria-label={`Batal pilih ${item.name}`}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-danger-ink hover:bg-danger-bg/60"
                    >
                      &times;
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 cursor-pointer rounded-xl border border-border bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-muted"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending || !selectedEventId || totalActionItems === 0}
              className="min-h-11 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? "Menyimpan..." : "Simpan Penugasan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AddAssignmentModal({
  events,
  employees,
  existingAssignments,
  inventoryItems = [],
  defaultEventId = "",
}: {
  events: AssignableEventOption[];
  employees: AssignableEmployeeOption[];
  existingAssignments: ExistingAssignmentSchedule[];
  inventoryItems?: AssignableInventoryOption[];
  defaultEventId?: string;
}) {
  const [open, setOpen] = useState(false);
  const handleClose = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={events.length === 0}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink shadow-xs transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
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
        <span>Tambah Penugasan</span>
      </button>

      {open && (
        <AddAssignmentDialog
          events={events}
          employees={employees}
          existingAssignments={existingAssignments}
          inventoryItems={inventoryItems}
          defaultEventId={defaultEventId}
          onClose={handleClose}
        />
      )}
    </>
  );
}
