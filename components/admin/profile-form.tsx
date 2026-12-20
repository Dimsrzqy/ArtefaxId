"use client";

import { useActionState } from "react";
import {
  updateOwnProfileAction,
  type ProfileActionState,
} from "@/app/actions/users";

const initialState: ProfileActionState = {};

export function AdminProfileForm({
  defaultName,
  defaultWhatsapp,
  email,
}: {
  defaultName: string;
  defaultWhatsapp: string;
  email: string;
}) {
  const [state, formAction, isPending] = useActionState(
    updateOwnProfileAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-4" suppressHydrationWarning>
      {state.error && (
        <div
          role="alert"
          className="rounded-lg border border-danger-ink/25 bg-danger-bg px-3.5 py-3 text-sm text-danger-ink"
        >
          {state.error}
        </div>
      )}

      {state.success && (
        <div
          role="status"
          className="rounded-lg border border-success-ink/25 bg-success-bg px-3.5 py-3 text-sm text-success-ink"
        >
          {state.success}
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor="profile-email" className="block text-sm font-medium text-ink">
          Email
        </label>
        <input
          id="profile-email"
          type="email"
          value={email}
          disabled
          suppressHydrationWarning
          className="min-h-11 w-full cursor-not-allowed rounded-lg border border-border bg-surface-muted px-3.5 text-sm text-ink-muted"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="full_name" className="block text-sm font-medium text-ink">
          Nama Lengkap
        </label>
        <input
          id="full_name"
          name="full_name"
          type="text"
          required
          defaultValue={defaultName}
          suppressHydrationWarning
          className="min-h-11 w-full rounded-lg border border-border bg-bg px-3.5 text-sm text-ink focus:border-brand focus:bg-surface"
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
          defaultValue={defaultWhatsapp}
          suppressHydrationWarning
          className="min-h-11 w-full rounded-lg border border-border bg-bg px-3.5 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface"
        />
        <p className="text-xs text-ink-muted">
          Format otomatis disesuaikan ke 62... saat disimpan.
        </p>
      </div>

      <button
        type="submit"
        disabled={isPending}
        suppressHydrationWarning
        className="min-h-11 cursor-pointer rounded-lg bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Menyimpan..." : "Simpan Perubahan"}
      </button>
    </form>
  );
}
