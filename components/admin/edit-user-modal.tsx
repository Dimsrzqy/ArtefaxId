"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import {
  updateUserModalAction,
  type ProfileActionState,
} from "@/app/actions/users";

interface EditableUser {
  id: string;
  full_name: string;
  whatsapp_number: string;
  role: "admin" | "karyawan";
  status: "menunggu" | "aktif" | "nonaktif";
}

const initialState: ProfileActionState = {};

function EditUserDialog({
  user,
  onClose,
}: {
  user: EditableUser;
  onClose: () => void;
}) {
  const [state, formAction, isPending] = useActionState(
    updateUserModalAction,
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
    const t = window.setTimeout(onClose, 500);
    return () => window.clearTimeout(t);
  }, [state.success, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Tutup modal edit user"
        onClick={onClose}
        className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
      />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`edit-user-title-${user.id}`}
            className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-border bg-surface text-left shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <h2
                  id={`edit-user-title-${user.id}`}
                  className="text-base font-bold text-ink"
                >
                  Edit User &amp; Role
                </h2>
                <p className="text-xs text-ink-muted">
                  Ubah nama, nomor WhatsApp, role, dan status akun.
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
              <input type="hidden" name="user_id" value={user.id} />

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
                <label className="block text-xs font-semibold text-ink">
                  Nama Lengkap
                </label>
                <input
                  name="full_name"
                  type="text"
                  required
                  defaultValue={user.full_name}
                  className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink">
                  Nomor WhatsApp
                </label>
                <input
                  name="whatsapp_number"
                  type="tel"
                  inputMode="tel"
                  required
                  defaultValue={user.whatsapp_number}
                  className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3.5 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-ink">
                    Role
                  </label>
                  <select
                    name="role"
                    defaultValue={user.role}
                    className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3 text-sm text-ink focus:border-brand focus:bg-surface"
                  >
                    <option value="karyawan">Karyawan</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-ink">
                    Status
                  </label>
                  <select
                    name="status"
                    defaultValue={user.status}
                    className="min-h-11 w-full rounded-xl border border-border bg-bg/60 px-3 text-sm text-ink focus:border-brand focus:bg-surface"
                  >
                    <option value="aktif">Aktif</option>
                    <option value="menunggu">Menunggu</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                </div>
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
                  {isPending ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
  );
}

export function EditUserModal({
  user,
  disabled,
}: {
  user: EditableUser;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const handleClose = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        aria-label={`Edit user ${user.full_name}`}
        title={disabled ? "Akun sendiri dikunci" : "Edit"}
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-brand/25 bg-brand/8 text-brand transition-colors duration-150 hover:bg-brand/15 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      </button>

      {open && <EditUserDialog user={user} onClose={handleClose} />}
    </>
  );
}
