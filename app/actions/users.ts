"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isValidUuid,
  isValidWhatsapp,
  normalizeSafeWhatsapp,
  sanitizeText,
} from "@/lib/security/validate";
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

export async function updateOwnProfileAction(
  _prevState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.status !== "aktif") {
    return { error: "Sesi tidak valid." };
  }

  const fullName = sanitizeText(formData.get("full_name"), 120);
  const whatsappNumber = normalizeSafeWhatsapp(formData.get("whatsapp_number"));

  if (fullName.length < 2) {
    return { error: "Nama lengkap minimal 2 karakter." };
  }

  if (!isValidWhatsapp(whatsappNumber)) {
    return { error: "Nomor WhatsApp harus angka valid (10–17 digit)." };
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
  revalidatePath("/karyawan/job");
  revalidatePath("/karyawan/barang");
  revalidatePath("/karyawan/profil");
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
  const fullName = sanitizeText(formData.get("full_name"), 120);
  const whatsappNumber = normalizeSafeWhatsapp(formData.get("whatsapp_number"));
  const nextRole = String(formData.get("role") ?? "") as UserRole;
  const nextStatus = String(formData.get("status") ?? "") as AccountStatus;

  if (!isValidUuid(targetId) || fullName.length < 2) {
    return { error: "Data user tidak valid atau nama minimal 2 karakter." };
  }
  if (!isValidWhatsapp(whatsappNumber)) {
    return { error: "Nomor WhatsApp harus angka valid (10–17 digit)." };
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

export async function deleteUserAction(formData: FormData) {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return;
  }

  const targetId = String(formData.get("user_id") ?? "").trim();
  if (!isValidUuid(targetId) || targetId === user.id) {
    return;
  }

  const adminSupabase = createAdminClient();
  if (!adminSupabase) return;

  // Hapus akun dari Supabase Auth (otomatis menghapus baris di public.profiles lewat ON DELETE CASCADE)
  const { error } = await adminSupabase.auth.admin.deleteUser(targetId);

  if (error) {
    // Fallback jika user sudah tidak ada di auth.users tetapi masih tersisa di profiles
    await adminSupabase.from("profiles").delete().eq("id", targetId);
  }

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/admin/karyawan");
}
