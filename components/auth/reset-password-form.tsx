"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  checkResetSessionAction,
  exchangeResetCodeAction,
  updateResetPasswordAction,
  type AuthActionState,
} from "@/app/actions/auth";

const initialState: AuthActionState = {};

export function ResetPasswordForm() {
  const [ready, setReady] = useState(false);
  const [sessionValid, setSessionValid] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const exchangePromiseRef = useRef<Promise<{ ok: boolean; error?: string }> | null>(null);

  const [state, formAction, isPending] = useActionState(
    updateResetPasswordAction,
    initialState
  );

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");

      if (code) {
        if (!exchangePromiseRef.current) {
          exchangePromiseRef.current = exchangeResetCodeAction(code);
        }

        const res = await exchangePromiseRef.current;
        if (cancelled) return;

        if (res.ok) {
          window.history.replaceState({}, "", window.location.pathname);
          setSessionValid(true);
        } else {
          setVerifyError(
            res.error ??
              "Link reset password tidak valid atau sudah kedaluwarsa. Silakan kirim ulang dari halaman login."
          );
        }
        setReady(true);
        return;
      }

      const { hasSession } = await checkResetSessionAction();
      if (!cancelled) {
        setSessionValid(hasSession);
        setReady(true);
      }
    };

    init();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) {
    return (
      <p className="text-center text-sm text-ink-muted">
        Memverifikasi link reset password...
      </p>
    );
  }

  if (state.success) {
    return (
      <div className="space-y-4 text-center">
        <div
          role="status"
          className="rounded-xl border border-success-ink/25 bg-success-bg px-4 py-3 text-xs leading-5 font-medium text-success-ink"
        >
          {state.success}
        </div>
        <Link
          href="/"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink shadow-xs transition-colors hover:bg-accent-hover"
        >
          Kembali ke Halaman Login
        </Link>
      </div>
    );
  }

  if (!sessionValid) {
    return (
      <div className="space-y-4 text-center">
        <div
          role="alert"
          className="rounded-xl border border-danger-ink/25 bg-danger-bg px-4 py-3 text-xs leading-5 font-medium text-danger-ink"
        >
          {verifyError ??
            "Link konfirmasi reset password tidak ditemukan atau sudah kedaluwarsa. Silakan minta link baru dari halaman login."}
        </div>
        <Link
          href="/"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
        >
          Kembali ke Login
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.error && (
        <div
          role="alert"
          className="rounded-xl border border-danger-ink/25 bg-danger-bg px-3.5 py-3 text-center text-xs font-medium text-danger-ink"
        >
          {state.error}
        </div>
      )}

      <div className="space-y-1.5">
        <label
          htmlFor="new-password"
          className="block text-xs font-semibold text-ink"
        >
          Password Baru
        </label>
        <div className="relative">
          <input
            id="new-password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            minLength={6}
            autoComplete="new-password"
            placeholder="Minimal 6 karakter"
            className="min-h-11 w-full rounded-xl border border-border bg-bg/60 pr-11 pl-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
            className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
          >
            {showPassword ? (
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <line x1="1" x2="23" y1="1" y2="23" />
              </svg>
            ) : (
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="confirm-password"
          className="block text-xs font-semibold text-ink"
        >
          Konfirmasi Password Baru
        </label>
        <div className="relative">
          <input
            id="confirm-password"
            name="confirm_password"
            type={showConfirmPassword ? "text" : "password"}
            required
            minLength={6}
            autoComplete="new-password"
            placeholder="Ulangi password baru"
            className="min-h-11 w-full rounded-xl border border-border bg-bg/60 pr-11 pl-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface"
          />
          <button
            type="button"
            onClick={() => setShowConfirmPassword((prev) => !prev)}
            aria-label={
              showConfirmPassword
                ? "Sembunyikan konfirmasi password"
                : "Lihat konfirmasi password"
            }
            className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
          >
            {showConfirmPassword ? (
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <line x1="1" x2="23" y1="1" y2="23" />
              </svg>
            ) : (
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 w-full cursor-pointer rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink shadow-xs transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Menyimpan..." : "Simpan Password Baru"}
      </button>
    </form>
  );
}
