"use client";

import { useActionState, useEffect } from "react";
import {
  updateOwnProfileAction,
  type ProfileActionState,
} from "@/app/actions/users";

const initialState: ProfileActionState = {};

function EditProfileDialog({
  onClose,
  defaultName,
  defaultWhatsapp,
  email,
}: {
  onClose: () => void;
  defaultName: string;
  defaultWhatsapp: string;
  email: string;
}) {
  const [state, formAction, isPending] = useActionState(
    updateOwnProfileAction,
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
    const t = window.setTimeout(() => onClose(), 500);
    return () => window.clearTimeout(t);
  }, [state.success, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Tutup modal edit profil"
        onClick={onClose}
        className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-profile-modal-title"
        className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-border bg-surface shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2
              id="edit-profile-modal-title"
              className="text-base font-bold text-ink"
            >
              Edit Profil
            </h2>
            <p className="text-xs text-ink-muted">
              Perbarui nama tampilan dan nomor WhatsApp akun Anda.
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

        <form action={formAction} className="space-y-4 px-6 py-5">
          {state.error && (
            <div
              role="alert"
              className="rounded-xl border border-danger-ink/25 bg-danger-bg px-3.5 py-2.5 text-xs text-danger-ink"
            >
              {state.error}
            </div>
          )}

          {state.success && (
            <div
              role="status"
              className="rounded-xl border border-success-ink/25 bg-success-bg px-3.5 py-2.5 text-xs text-success-ink"
            >
              {state.success}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="modal-profile-email"
              className="block text-xs font-semibold text-ink"
            >
              Email
            </label>
            <input
              id="modal-profile-email"
              type="email"
              value={email}
              disabled
              className="min-h-11 w-full cursor-not-allowed rounded-xl border border-border bg-surface-muted px-3.5 text-sm text-ink-muted"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="modal-profile-name"
              className="block text-xs font-semibold text-ink"
            >
              Nama Lengkap
            </label>
            <input
              id="modal-profile-name"
              name="full_name"
              type="text"
              required
              defaultValue={defaultName}
              className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="modal-profile-wa"
              className="block text-xs font-semibold text-ink"
            >
              Nomor WhatsApp
            </label>
            <input
              id="modal-profile-wa"
              name="whatsapp_number"
              type="tel"
              inputMode="tel"
              required
              defaultValue={defaultWhatsapp}
              className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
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
              {isPending ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function EditProfileModal({
  open,
  onClose,
  defaultName,
  defaultWhatsapp,
  email,
}: {
  open: boolean;
  onClose: () => void;
  defaultName: string;
  defaultWhatsapp: string;
  email: string;
}) {
  if (!open) return null;
  return (
    <EditProfileDialog
      onClose={onClose}
      defaultName={defaultName}
      defaultWhatsapp={defaultWhatsapp}
      email={email}
    />
  );
}
