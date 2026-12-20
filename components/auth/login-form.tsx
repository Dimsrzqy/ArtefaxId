"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { loginAction, type AuthActionState } from "@/app/actions/auth";
import { ForgotPasswordDialog } from "@/components/auth/forgot-password-modal";

const initialState: AuthActionState = {};

export function LoginForm({ supabaseReady }: { supabaseReady: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const [state, formAction, isPending] = useActionState(
    async (prevState: AuthActionState, formData: FormData) => {
      const next = await loginAction(prevState, formData);
      if (next.clearField === "email") {
        setEmail("");
      } else if (next.clearField === "password") {
        setPassword("");
      }
      return next;
    },
    initialState
  );

  return (
    <>
    <form
      action={formAction}
      className="space-y-4"
      noValidate
      suppressHydrationWarning
    >
      {!supabaseReady && (
        <div
          role="status"
          className="rounded-xl border border-warning-ink/25 bg-warning-bg px-3.5 py-3 text-center text-xs leading-5 text-warning-ink"
        >
          Supabase belum terhubung. Lengkapi{" "}
          <code className="font-semibold">NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
          <code className="font-semibold">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
          di <code className="font-semibold">.env.local</code>.
        </div>
      )}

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
          htmlFor="email"
          className="block text-xs font-semibold text-ink"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          suppressHydrationWarning
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={Boolean(state.emailError)}
          placeholder="nama@gmail.com"
          className={`min-h-11 w-full rounded-xl border bg-bg/60 px-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:bg-surface ${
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

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="password"
            className="block text-xs font-semibold text-ink"
          >
            Password
          </label>
          <button
            type="button"
            onClick={() => setForgotOpen(true)}
            className="cursor-pointer text-xs font-semibold text-brand hover:text-brand-hover hover:underline"
          >
            Lupa password?
          </button>
        </div>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            suppressHydrationWarning
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(state.passwordError)}
            placeholder="Masukkan password"
            className={`min-h-11 w-full rounded-xl border bg-bg/60 pl-3.5 pr-11 text-sm text-ink placeholder:text-ink-muted/70 focus:bg-surface ${
              state.passwordError
                ? "border-danger-ink focus:border-danger-ink"
                : "border-border focus:border-brand"
            }`}
          />
          <button
            type="button"
            suppressHydrationWarning
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
            className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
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
        {state.passwordError && (
          <p
            role="alert"
            className="text-xs font-medium text-danger-ink"
          >
            {state.passwordError}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending}
        suppressHydrationWarning
        className="min-h-11 w-full cursor-pointer rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink shadow-xs transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Memproses..." : "Masuk ke Web Artefax"}
      </button>

      <div className="border-t border-border pt-4 text-center text-sm text-ink-muted">
        Karyawan baru?{" "}
        <Link
          href="/daftar"
          className="font-semibold text-brand underline decoration-border underline-offset-4 hover:text-brand-hover hover:decoration-brand"
        >
          Daftar akun karyawan
        </Link>
      </div>
    </form>

    {forgotOpen && (
      <ForgotPasswordDialog
        defaultEmail={email}
        onClose={() => setForgotOpen(false)}
      />
    )}
    </>
  );
}
