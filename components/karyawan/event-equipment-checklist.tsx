"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  markEventEquipmentReadyBatchAction,
  returnEventEquipmentBatchAction,
} from "@/app/actions/loans";
import { StatusBadge } from "@/components/ui/status-badge";

export interface EventChecklistItem {
  targetType: "loan" | "external";
  targetId: string;
  itemId?: string;
  code?: string | null;
  name: string;
  qty: number;
  note?: string | null;
  ready: boolean;
  returned: boolean;
  returnCondition?: "baik" | "rusak" | null;
}

function itemKeyOf(item: Pick<EventChecklistItem, "targetType" | "targetId">) {
  return `${item.targetType}:${item.targetId}`;
}

export function EventEquipmentChecklist({
  eventId,
  eventStatus,
  items,
  canCheck,
  showReturnControls,
}: {
  eventId: string;
  eventStatus: "terjadwal" | "berlangsung" | "selesai" | "dibatalkan";
  items: EventChecklistItem[];
  canCheck: boolean;
  showReturnControls: boolean;
}) {
  const [localOverrides, setLocalOverrides] = useState<
    Record<
      string,
      { ready?: boolean; returned?: boolean; returnCondition?: "baik" | "rusak" }
    >
  >({});
  const [selectedReadyKeys, setSelectedReadyKeys] = useState<string[]>([]);
  const [selectedReturnKeys, setSelectedReturnKeys] = useState<string[]>([]);
  const [returnConditions, setReturnConditions] = useState<
    Record<string, "baik" | "rusak">
  >({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const effectiveItems = items.map((item) => {
    const ov = localOverrides[itemKeyOf(item)];
    if (!ov) return item;
    return {
      ...item,
      ready: ov.ready ?? item.ready,
      returned: ov.returned ?? item.returned,
      returnCondition: ov.returnCondition ?? item.returnCondition,
    };
  });

  if (effectiveItems.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-bg/40 px-3.5 py-3 text-xs text-ink-muted">
        <p className="font-semibold text-ink">Daftar Alat Event</p>
        <p className="mt-1">Belum ada alat yang dilist untuk event ini.</p>
      </div>
    );
  }

  const totalCount = effectiveItems.length;
  const readyCount = effectiveItems.filter((i) => i.ready || i.returned).length;
  const returnedCount = effectiveItems.filter((i) => i.returned).length;
  const unreturnedCount = totalCount - returnedCount;
  const readyProgressPercent = Math.round((readyCount / totalCount) * 100);

  const pendingReadyItems = effectiveItems.filter(
    (i) => !i.ready && !i.returned
  );
  const pendingReturnItems = effectiveItems.filter(
    (i) => i.ready && !i.returned
  );

  const isReturnPhase =
    pendingReadyItems.length === 0 && pendingReturnItems.length > 0;
  const isReadyPhase = pendingReadyItems.length > 0;
  const needsReturnAttention =
    eventStatus === "selesai" && unreturnedCount > 0;

  const activeSelectionKeys = isReadyPhase
    ? selectedReadyKeys.filter((k) =>
        pendingReadyItems.some((i) => itemKeyOf(i) === k)
      )
    : selectedReturnKeys.filter((k) =>
        pendingReturnItems.some((i) => itemKeyOf(i) === k)
      );

  const activeCandidateItems = isReadyPhase
    ? pendingReadyItems
    : isReturnPhase
      ? pendingReturnItems
      : [];

  const allActiveSelected =
    activeCandidateItems.length > 0 &&
    activeSelectionKeys.length === activeCandidateItems.length;

  const toggleItemSelection = (key: string) => {
    if (isReadyPhase) {
      setSelectedReadyKeys((prev) =>
        prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
      );
    } else if (isReturnPhase) {
      setSelectedReturnKeys((prev) =>
        prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
      );
    }
  };

  const toggleSelectAll = () => {
    const keys = activeCandidateItems.map(itemKeyOf);
    if (isReadyPhase) {
      setSelectedReadyKeys(allActiveSelected ? [] : keys);
    } else if (isReturnPhase) {
      setSelectedReturnKeys(allActiveSelected ? [] : keys);
    }
  };

  const handleConfirmReady = () => {
    if (!canCheck || !isReadyPhase || isPending) return;
    const targets = pendingReadyItems.filter((i) =>
      activeSelectionKeys.includes(itemKeyOf(i))
    );
    if (targets.length === 0) return;

    setErrorMsg(null);
    setLocalOverrides((prev) => {
      const next = { ...prev };
      for (const item of targets) {
        const key = itemKeyOf(item);
        next[key] = { ...next[key], ready: true };
      }
      return next;
    });
    setSelectedReadyKeys([]);

    startTransition(async () => {
      const res = await markEventEquipmentReadyBatchAction({
        eventId,
        items: targets.map((i) => ({
          targetType: i.targetType,
          targetId: i.targetId,
        })),
      });
      if (res.error) {
        setErrorMsg(res.error);
        setLocalOverrides((prev) => {
          const next = { ...prev };
          for (const item of targets) {
            const key = itemKeyOf(item);
            next[key] = { ...next[key], ready: item.ready };
          }
          return next;
        });
        return;
      }
      router.refresh();
    });
  };

  const handleConfirmReturn = () => {
    if (!canCheck || !showReturnControls || !isReturnPhase || isPending) return;
    const targets = pendingReturnItems.filter((i) =>
      activeSelectionKeys.includes(itemKeyOf(i))
    );
    if (targets.length === 0) return;

    setErrorMsg(null);
    setLocalOverrides((prev) => {
      const next = { ...prev };
      for (const item of targets) {
        const key = itemKeyOf(item);
        const cond = returnConditions[key] ?? "baik";
        next[key] = {
          ...next[key],
          ready: true,
          returned: true,
          returnCondition: cond,
        };
      }
      return next;
    });
    setSelectedReturnKeys([]);

    startTransition(async () => {
      const res = await returnEventEquipmentBatchAction({
        eventId,
        items: targets.map((i) => ({
          targetType: i.targetType,
          targetId: i.targetId,
          itemId: i.itemId,
          condition: returnConditions[itemKeyOf(i)] ?? "baik",
        })),
      });
      if (res.error) {
        setErrorMsg(res.error);
        setLocalOverrides((prev) => {
          const next = { ...prev };
          for (const item of targets) {
            const key = itemKeyOf(item);
            next[key] = {
              ...next[key],
              returned: item.returned,
              returnCondition: item.returnCondition ?? undefined,
            };
          }
          return next;
        });
        return;
      }
      router.refresh();
    });
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-bg/40 p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-ink">
            {canCheck ? "Checklist Alat Event (PIC)" : "Daftar Alat Event"}
          </p>
          <p className="mt-0.5 text-[11px] tabular-nums text-ink-muted">
            Siap dibawa: {readyCount}/{totalCount} &bull; Kembali:{" "}
            {returnedCount}/{totalCount}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

          {canCheck && isReadyPhase && activeSelectionKeys.length > 0 && (
            <button
              type="button"
              disabled={isPending}
              onClick={handleConfirmReady}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink shadow-xs transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? "Menyimpan..." : `Siap (${activeSelectionKeys.length})`}
            </button>
          )}

          {canCheck &&
            showReturnControls &&
            isReturnPhase &&
            activeSelectionKeys.length > 0 && (
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmReturn}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-brand-ink shadow-xs transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending
                  ? "Menyimpan..."
                  : `Kembalikan (${activeSelectionKeys.length})`}
              </button>
            )}
        </div>
      </div>

      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-border/80"
        aria-hidden="true"
      >
        <div
          className="h-full rounded-full bg-brand transition-all duration-150"
          style={{ width: `${readyProgressPercent}%` }}
        />
      </div>

      {canCheck && activeCandidateItems.length > 1 && (
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-ink-muted">
            {isReadyPhase
              ? "Centang alat yang siap dibawa, lalu tekan Siap."
              : "Centang alat yang sudah kembali, lalu tekan Kembalikan."}
          </span>
          <button
            type="button"
            onClick={toggleSelectAll}
            className="shrink-0 cursor-pointer font-semibold text-brand hover:text-brand-hover"
          >
            {allActiveSelected ? "Batal pilih" : "Pilih semua"}
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-danger-ink/25 bg-danger-bg px-3 py-2 text-[11px] font-medium text-danger-ink"
        >
          {errorMsg}
        </div>
      )}

      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
        {effectiveItems.map((item) => {
          const key = itemKeyOf(item);
          const isEligibleForReadyCheck =
            canCheck && isReadyPhase && !item.ready && !item.returned;
          const isEligibleForReturnCheck =
            canCheck &&
            showReturnControls &&
            isReturnPhase &&
            item.ready &&
            !item.returned;
          const isInteractiveRow =
            isEligibleForReadyCheck || isEligibleForReturnCheck;
          const isChecked = isInteractiveRow
            ? activeSelectionKeys.includes(key)
            : false;
          const selectedCond = returnConditions[key] ?? "baik";

          return (
            <li
              key={key}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                {isInteractiveRow ? (
                  <label
                    htmlFor={`chk-${key}`}
                    className="-my-2 -ml-2 flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg"
                  >
                    <input
                      id={`chk-${key}`}
                      type="checkbox"
                      checked={isChecked}
                      disabled={isPending}
                      onChange={() => toggleItemSelection(key)}
                      aria-label={
                        isEligibleForReadyCheck
                          ? `Pilih ${item.name} siap dibawa`
                          : `Pilih ${item.name} untuk dikembalikan`
                      }
                      className="h-5 w-5 cursor-pointer rounded border-border accent-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed"
                    />
                  </label>
                ) : (
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-[11px] font-bold ${
                      item.returned || item.ready
                        ? "border-success-ink/40 bg-success-bg text-success-ink"
                        : "border-border bg-bg text-ink-muted"
                    }`}
                  >
                    {item.returned || item.ready ? "✓" : ""}
                  </span>
                )}

                <div className="min-w-0">
                  <p className="font-semibold text-ink">
                    {item.code && (
                      <span className="mr-1.5 rounded border border-border bg-bg px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-brand">
                        {item.code}
                      </span>
                    )}
                    <span
                      className={
                        item.returned ? "text-ink-muted line-through" : ""
                      }
                    >
                      {item.name}
                    </span>{" "}
                    <span className="font-semibold tabular-nums text-brand">
                      &times;{item.qty}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    {item.targetType === "external"
                      ? item.note || "Luar inventori"
                      : "Inventori gudang"}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {item.returned ? (
                  <StatusBadge
                    tone={
                      item.returnCondition === "rusak" ? "danger" : "success"
                    }
                  >
                    Kembali (
                    {item.returnCondition === "rusak" ? "Rusak" : "Baik"})
                  </StatusBadge>
                ) : isEligibleForReturnCheck ? (
                  <select
                    value={selectedCond}
                    onChange={(e) =>
                      setReturnConditions((prev) => ({
                        ...prev,
                        [key]: e.target.value === "rusak" ? "rusak" : "baik",
                      }))
                    }
                    aria-label={`Kondisi kembali ${item.name}`}
                    className="min-h-10 cursor-pointer rounded-lg border border-border bg-bg px-2.5 text-xs text-ink focus:border-brand focus:bg-surface"
                  >
                    <option value="baik">Baik</option>
                    <option value="rusak">Rusak</option>
                  </select>
                ) : item.ready ? (
                  <StatusBadge tone="success">Siap</StatusBadge>
                ) : (
                  <StatusBadge tone="warning">Belum dicek</StatusBadge>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
