"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabaseConfig } from "@/lib/supabase/config";

export interface AuthActionState {
  error?: string;
  emailError?: string;
  passwordError?: string;
  clearField?: "email" | "password";
  attemptId?: number;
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
  const attemptId = Date.now();

  if (!email && !password) {
    return {
      emailError: "Email wajib diisi.",
      passwordError: "Password wajib diisi.",
      attemptId,
    };
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      emailError: "Email Anda salah atau format tidak valid.",
      clearField: "email",
      attemptId,
    };
  }

  if (!password) {
    return {
      passwordError: "Password wajib diisi.",
      clearField: "password",
      attemptId,
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { error: "Koneksi Supabase tidak tersedia.", attemptId };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    const adminSupabase = createAdminClient();
    if (adminSupabase) {
      const { data: usersData } = await adminSupabase.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      const emailExists = (usersData?.users ?? []).some(
        (u) => u.email?.toLowerCase() === email.toLowerCase()
      );

      if (!emailExists) {
        return {
          emailError: "Email Anda salah atau belum terdaftar.",
          clearField: "email",
          attemptId,
        };
      }

      return {
        passwordError: "Password Anda salah. Silakan masukkan ulang password.",
        clearField: "password",
        attemptId,
      };
    }

    return {
      error: "Email atau password tidak sesuai.",
      clearField: "password",
      attemptId,
    };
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

export async function requestPasswordResetAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return {
      error:
        "Supabase belum dikonfigurasi. Lengkapi .env.local terlebih dahulu.",
    };
  }

  const email = String(formData.get("email") ?? "").trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { emailError: "Masukkan alamat email yang valid." };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { error: "Koneksi Supabase tidak tersedia." };
  }

  const hdrs = await headers();
  const origin = hdrs.get("origin");
  const host = hdrs.get("x-forwarded-host") ?? hdrs.get("host") ?? "localhost:3000";
  const proto = hdrs.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  const baseUrl = origin || `${proto}://${host}`;
  const redirectTo = `${baseUrl}/reset-password`;

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo,
  });

  if (error) {
    return { error: error.message };
  }

  return {
    success:
      "Link konfirmasi reset password telah dikirim ke email Anda. Silakan cek kotak masuk atau folder spam, lalu klik tombol Reset password di dalam email tersebut.",
  };
}

export async function exchangeResetCodeAction(
  code: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanCode = code.trim();
  if (!cleanCode) {
    return { ok: false, error: "Kode konfirmasi tidak ditemukan." };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { ok: false, error: "Koneksi Supabase tidak tersedia." };
  }

  const { data, error } = await supabase.auth.exchangeCodeForSession(cleanCode);
  if (error || !data.user) {
    const {
      data: { user: existingUser },
    } = await supabase.auth.getUser();
    if (existingUser) {
      return { ok: true };
    }
    return {
      ok: false,
      error:
        "Link reset password tidak valid atau sudah kedaluwarsa. Silakan kirim ulang dari halaman login.",
    };
  }

  return { ok: true };
}

export async function checkResetSessionAction(): Promise<{ hasSession: boolean }> {
  const supabase = await createClient();
  if (!supabase) return { hasSession: false };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { hasSession: Boolean(user) };
}

export async function updateResetPasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (password.length < 6) {
    return { error: "Password baru minimal 6 karakter." };
  }
  if (password !== confirmPassword) {
    return { error: "Konfirmasi password tidak sama." };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { error: "Koneksi Supabase tidak tersedia." };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      error:
        "Sesi reset password tidak valid atau sudah berakhir. Silakan kirim ulang link reset dari halaman login.",
    };
  }

  const adminClient = createAdminClient();
  if (adminClient) {
    const { error: adminUpdateError } =
      await adminClient.auth.admin.updateUserById(user.id, { password });
    if (adminUpdateError) {
      return { error: adminUpdateError.message };
    }
  } else {
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      return { error: updateError.message };
    }
  }

  await supabase.auth.signOut();
  return {
    success:
      "Password berhasil diperbarui. Silakan masuk kembali menggunakan password baru Anda.",
  };
}
