"use client";

import { useActionState } from "react";
import Link from "next/link";
import { loginAction, type AuthActionState } from "@/app/actions/auth";

const initialState: AuthActionState = {};

export function LoginForm({ supabaseReady }: { supabaseReady: boolean }) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {!supabaseReady && (
        <div
          role="status"
          className="rounded-md border border-warning-ink/25 bg-warning-bg px-3.5 py-3 text-xs leading-5 text-warning-ink"
        >
          Supabase belum terhubung. Lengkapi{" "}
          <code className="font-semibold">NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
          <code className="font-semibold">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
          di <code className="font-semibold">.env.local</code>, lalu jalankan{" "}
          <code className="font-semibold">supabase/schema.sql</code>.
        </div>
      )}

      {state.error && (
        <div
          role="alert"
          className="rounded-md border border-danger-ink/25 bg-danger-bg px-3.5 py-3 text-sm text-danger-ink"
        >
          {state.error}
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor="email" className="block text-sm font-medium text-ink">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="nama@perusahaan.id"
          className="min-h-11 w-full rounded-lg border border-border bg-surface-muted/60 px-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="password"
          className="block text-sm font-medium text-ink"
        >
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="Masukkan password"
          className="min-h-11 w-full rounded-lg border border-border bg-surface-muted/60 px-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 w-full cursor-pointer rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Memproses..." : "Masuk ke Web Artefax"}
      </button>

      <div className="border-t border-border pt-4 text-center text-sm text-ink-muted">
        Karyawan baru?{" "}
        <Link
          href="/daftar"
          className="font-medium text-brand underline decoration-border underline-offset-4 hover:text-brand-hover hover:decoration-brand"
        >
          Daftar akun karyawan
        </Link>
      </div>
    </form>
  );
}
