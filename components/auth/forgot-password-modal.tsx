"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import {
  requestPasswordResetAction,
  type AuthActionState,
} from "@/app/actions/auth";

const initialState: AuthActionState = {};

export function ForgotPasswordDialog({
  defaultEmail,
  onClose,
}: {
  defaultEmail: string;
  onClose: () => void;
}) {
  const [email, setEmail] = useState(defaultEmail);
  const [sent, setSent] = useState(false);

  const [state, formAction, isPending] = useActionState(
    async (prev: AuthActionState, formData: FormData) => {
      const next = await requestPasswordResetAction(prev, formData);
      if (next.success) {
        setSent(true);
      }
      return next;
    },
    initialState
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Tutup popup reset password"
        onClick={onClose}
        className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Reset Password via Email"
        className="relative z-10 w-full max-w-sm rounded-2xl border border-border bg-surface text-left shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-ink">Reset Password</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {sent
                ? "Link konfirmasi sudah dikirim ke email Anda."
                : "Masukkan email terdaftar untuk menerima link reset password."}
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

        <div className="px-5 py-4">
          {sent ? (
            <div className="space-y-4">
              <div
                role="status"
                className="space-y-1.5 rounded-xl border border-success-ink/25 bg-success-bg px-4 py-3 text-xs leading-5 text-success-ink"
              >
                <p className="font-semibold">Email reset telah dikirim</p>
                <p>
                  Silakan buka inbox <strong>{email}</strong> (atau folder
                  spam), lalu klik tautan <strong>Reset password</strong> di
                  browser yang sama untuk membuat password baru.
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="min-h-10 flex-1 cursor-pointer rounded-xl border border-border bg-surface text-xs font-semibold text-ink hover:bg-surface-muted"
                >
                  Kirim Ulang
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-10 flex-1 cursor-pointer rounded-xl bg-accent text-xs font-semibold text-accent-ink shadow-xs hover:bg-accent-hover"
                >
                  Selesai
                </button>
              </div>
            </div>
          ) : (
            <form action={formAction} className="space-y-3.5" noValidate>
              {state.error && (
                <div
                  role="alert"
                  className="rounded-xl border border-danger-ink/25 bg-danger-bg px-3.5 py-2.5 text-xs font-medium text-danger-ink"
                >
                  {state.error}
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="reset-email"
                  className="block text-xs font-semibold text-ink"
                >
                  Email Terdaftar
                </label>
                <input
                  id="reset-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@perusahaan.id"
                  className={`min-h-11 w-full rounded-xl border bg-bg px-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:bg-surface ${
                    state.emailError
                      ? "border-danger-ink focus:border-danger-ink"
                      : "border-border focus:border-brand"
                  }`}
                />
                {state.emailError && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-danger-ink"
                  >
                    {state.emailError}
                  </p>
                )}
              </div>

              <div className="flex gap-2 pt-1">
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
                  {isPending ? "Mengirim..." : "Kirim Link Reset"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function ForgotPasswordModal({
  defaultEmail,
}: {
  defaultEmail: string;
}) {
  const [open, setOpen] = useState(false);
  const handleClose = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="cursor-pointer text-xs font-semibold text-brand hover:text-brand-hover hover:underline"
      >
        Lupa password?
      </button>

      {open && (
        <ForgotPasswordDialog defaultEmail={defaultEmail} onClose={handleClose} />
      )}
    </>
  );
}
