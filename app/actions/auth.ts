"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

export interface AuthActionState {
  error?: string;
  success?: string;
}

function normalizeWhatsappNumber(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  return digits;
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return {
      error:
        "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local lalu muat ulang server.",
    };
  }

  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Email dan password wajib diisi." };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { error: "Koneksi Supabase tidak tersedia." };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return { error: "Email atau password tidak sesuai." };
  }

  if (process.env.DEV_FORCE_ADMIN === "true") {
    redirect("/admin");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", data.user.id)
    .single<{ role: "admin" | "karyawan"; status: "menunggu" | "aktif" | "nonaktif" }>();

  if (!profile || profile.status !== "aktif") {
    redirect("/menunggu");
  }

  if (profile.role === "admin") {
    redirect("/admin");
  }

  redirect("/karyawan/job");
}

export async function registerEmployeeAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return {
      error:
        "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local lalu muat ulang server.",
    };
  }

  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const whatsappRaw = String(formData.get("whatsapp_number") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!fullName || !email || !whatsappRaw || !password) {
    return { error: "Semua kolom pendaftaran wajib diisi." };
  }

  if (password.length < 6) {
    return { error: "Password minimal 6 karakter." };
  }

  const whatsappNumber = normalizeWhatsappNumber(whatsappRaw);
  if (whatsappNumber.length < 10) {
    return { error: "Masukkan nomor WhatsApp yang valid (minimal 10 digit)." };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { error: "Koneksi Supabase tidak tersedia." };
  }

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        whatsapp_number: whatsappNumber,
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  return {
    success:
      "Pendaftaran berhasil dikirim. Akun kamu berstatus Menunggu Persetujuan Admin. Setelah disetujui, kamu dapat masuk menggunakan email dan password ini.",
  };
}

export async function logoutAction() {
  const supabase = await createClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/");
}
