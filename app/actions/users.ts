"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getCurrentSession,
  type AccountStatus,
  type UserRole,
} from "@/lib/supabase/auth";

export async function updateUserRoleAction(formData: FormData) {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return;
  }

  const targetId = String(formData.get("user_id") ?? "").trim();
  const nextRole = String(formData.get("role") ?? "") as UserRole;
  const nextStatus = String(formData.get("status") ?? "") as AccountStatus;

  if (
    !targetId ||
    (nextRole !== "admin" && nextRole !== "karyawan") ||
    (nextStatus !== "menunggu" &&
      nextStatus !== "aktif" &&
      nextStatus !== "nonaktif")
  ) {
    return;
  }

  // Cegah admin menurunkan role atau menonaktifkan akunnya sendiri secara tidak sengaja
  if (targetId === user.id && (nextRole !== "admin" || nextStatus !== "aktif")) {
    return;
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return;

  await supabase
    .from("profiles")
    .update({
      role: nextRole,
      status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", targetId);

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/admin/karyawan");
}

export interface ProfileActionState {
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

export async function updateOwnProfileAction(
  _prevState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.status !== "aktif") {
    return { error: "Sesi tidak valid." };
  }

  const fullName = String(formData.get("full_name") ?? "").trim();
  const whatsappRaw = String(formData.get("whatsapp_number") ?? "").trim();

  if (!fullName) {
    return { error: "Nama lengkap wajib diisi." };
  }

  const whatsappNumber = normalizeWhatsappNumber(whatsappRaw);
  if (whatsappNumber.length < 10) {
    return { error: "Nomor WhatsApp minimal 10 digit." };
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) {
    return { error: "Koneksi database tidak tersedia." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      whatsapp_number: whatsappNumber,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/profil");
  revalidatePath("/admin/users");
  return { success: "Profil berhasil diperbarui." };
}

export async function updateUserModalAction(
  _prevState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return { error: "Hanya admin aktif yang dapat mengubah data user." };
  }

  const targetId = String(formData.get("user_id") ?? "").trim();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const whatsappNumber = normalizeWhatsappNumber(
    String(formData.get("whatsapp_number") ?? "").trim()
  );
  const nextRole = String(formData.get("role") ?? "") as UserRole;
  const nextStatus = String(formData.get("status") ?? "") as AccountStatus;

  if (!targetId || !fullName) {
    return { error: "Nama lengkap wajib diisi." };
  }
  if (whatsappNumber.length < 10) {
    return { error: "Nomor WhatsApp minimal 10 digit." };
  }
  if (
    (nextRole !== "admin" && nextRole !== "karyawan") ||
    (nextStatus !== "menunggu" &&
      nextStatus !== "aktif" &&
      nextStatus !== "nonaktif")
  ) {
    return { error: "Role atau status tidak valid." };
  }
  if (targetId === user.id && (nextRole !== "admin" || nextStatus !== "aktif")) {
    return { error: "Anda tidak dapat menurunkan role atau menonaktifkan akun sendiri." };
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return { error: "Koneksi database tidak tersedia." };

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      whatsapp_number: whatsappNumber,
      role: nextRole,
      status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", targetId);

  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/admin/karyawan");
  return { success: "Data user berhasil diperbarui." };
}
