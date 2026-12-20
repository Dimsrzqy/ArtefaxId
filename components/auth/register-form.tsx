"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  registerEmployeeAction,
  type AuthActionState,
} from "@/app/actions/auth";

const initialState: AuthActionState = {};

export function RegisterForm({ supabaseReady }: { supabaseReady: boolean }) {
  const [state, formAction, isPending] = useActionState(
    registerEmployeeAction,
    initialState
  );

  if (state.success) {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="rounded-md border border-success-ink/25 bg-success-bg px-4 py-3.5 text-sm leading-6 text-success-ink"
        >
          {state.success}
        </div>
        <Link
          href="/"
          className="flex min-h-11 w-full items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-brand-ink transition-colors duration-150 hover:bg-brand-hover"
        >
          Kembali ke Halaman Login
        </Link>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="space-y-4"
      noValidate
      suppressHydrationWarning
    >
      {!supabaseReady && (
        <div
          role="status"
          className="rounded-md border border-warning-ink/25 bg-warning-bg px-3.5 py-3 text-xs leading-5 text-warning-ink"
        >
          Supabase belum terhubung. Lengkapi kredensial Supabase di{" "}
          <code className="font-semibold">.env.local</code> untuk mengaktifkan
          pendaftaran.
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
        <label
          htmlFor="full_name"
          className="block text-sm font-medium text-ink"
        >
          Nama Lengkap
        </label>
        <input
          id="full_name"
          name="full_name"
          type="text"
          autoComplete="name"
          required
          suppressHydrationWarning
          placeholder="Nama lengkap sesuai identitas"
          className="min-h-11 w-full rounded-lg border border-border bg-surface-muted/60 px-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="whatsapp_number"
          className="block text-sm font-medium text-ink"
        >
          Nomor WhatsApp
        </label>
        <input
          id="whatsapp_number"
          name="whatsapp_number"
          type="tel"
          inputMode="tel"
          required
          suppressHydrationWarning
          placeholder="Contoh: 081234567890"
          className="min-h-11 w-full rounded-lg border border-border bg-surface-muted/60 px-3.5 text-sm text-ink tabular-nums placeholder:text-ink-muted/70 focus:border-accent"
        />
        <p className="text-xs text-ink-muted">
          Dipakai untuk menerima notifikasi penugasan event otomatis (format
          disesuaikan ke 62).
        </p>
      </div>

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
          suppressHydrationWarning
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
          autoComplete="new-password"
          required
          suppressHydrationWarning
          minLength={6}
          placeholder="Minimal 6 karakter"
          className="min-h-11 w-full rounded-lg border border-border bg-surface-muted/60 px-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        suppressHydrationWarning
        className="min-h-11 w-full cursor-pointer rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Mengirim pendaftaran..." : "Daftar sebagai Karyawan"}
      </button>

      <div className="border-t border-border pt-4 text-center text-sm text-ink-muted">
        Sudah punya akun?{" "}
        <Link
          href="/"
          className="font-medium text-brand underline decoration-border underline-offset-4 hover:text-brand-hover hover:decoration-brand"
        >
          Masuk di sini
        </Link>
      </div>
    </form>
  );
}
