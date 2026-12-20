"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";

interface ConfirmActionButtonProps {
  action: (formData: FormData) => Promise<void> | void;
  hiddenFields?: Record<string, string>;
  title: string;
  description: string;
  confirmLabel: string;
  tone?: "danger" | "brand" | "warning";
  triggerClassName?: string;
  triggerAriaLabel?: string;
  triggerTitle?: string;
  disabled?: boolean;
  onBeforeOpen?: () => void;
  children: ReactNode;
}

export function ConfirmActionButton({
  action,
  hiddenFields,
  title,
  description,
  confirmLabel,
  tone = "danger",
  triggerClassName,
  triggerAriaLabel,
  triggerTitle,
  disabled,
  onBeforeOpen,
  children,
}: ConfirmActionButtonProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPending) setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, isPending]);

  const handleConfirm = () => {
    const formData = new FormData();
    if (hiddenFields) {
      for (const [k, v] of Object.entries(hiddenFields)) {
        formData.append(k, v);
      }
    }
    startTransition(async () => {
      await action(formData);
      setOpen(false);
      router.refresh();
    });
  };

  const confirmBtnClass =
    tone === "danger"
      ? "bg-danger-ink text-white hover:bg-danger-ink/90"
      : tone === "warning"
        ? "bg-tertiary text-white hover:bg-tertiary/90"
        : "bg-accent text-accent-ink hover:bg-accent-hover";

  const iconBgClass =
    tone === "danger"
      ? "bg-danger-bg text-danger-ink"
      : tone === "warning"
        ? "bg-warning-bg text-warning-ink"
        : "bg-accent/15 text-brand";

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        aria-label={triggerAriaLabel}
        title={triggerTitle}
        onClick={() => {
          onBeforeOpen?.();
          setOpen(true);
        }}
        className={triggerClassName}
      >
        {children}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Tutup dialog konfirmasi"
            onClick={() => !isPending && setOpen(false)}
            className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            className="relative z-10 w-full max-w-sm rounded-2xl border border-border bg-surface p-6 text-left shadow-xl"
          >
            <div className="flex items-start gap-3.5">
              <span
                aria-hidden="true"
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconBgClass}`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" x2="12" y1="8" y2="12" />
                  <line x1="12" x2="12.01" y1="16" y2="16" />
                </svg>
              </span>
              <div className="min-w-0 space-y-1">
                <h2
                  id="confirm-dialog-title"
                  className="text-base font-bold text-ink"
                >
                  {title}
                </h2>
                <p className="text-xs leading-5 text-ink-muted">
                  {description}
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setOpen(false)}
                className="min-h-10 cursor-pointer rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirm}
                className={`min-h-10 cursor-pointer rounded-xl px-4 text-xs font-semibold transition-colors disabled:opacity-60 ${confirmBtnClass}`}
              >
                {isPending ? "Memproses..." : confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
