"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentSession, type AccountStatus } from "@/lib/supabase/auth";
import {
  isValidUuid,
  isValidWhatsapp,
  normalizeSafeWhatsapp,
  sanitizeText,
} from "@/lib/security/validate";

export async function updateEmployeeStatusAction(formData: FormData) {
  const { profile } = await getCurrentSession();
  if (!profile || profile.role !== "admin" || profile.status !== "aktif") {
    return;
  }

  const targetId = String(formData.get("employee_id") ?? "");
  const nextStatus = String(formData.get("status") ?? "") as AccountStatus;

  if (
    !targetId ||
    (nextStatus !== "aktif" && nextStatus !== "nonaktif")
  ) {
    return;
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return;

  await supabase
    .from("profiles")
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq("id", targetId)
    .eq("role", "karyawan");

  revalidatePath("/admin");
  revalidatePath("/admin/karyawan");
}

export interface EmployeeEditState {
  error?: string;
  success?: string;
}

export async function updateEmployeeAction(
  _prevState: EmployeeEditState,
  formData: FormData
): Promise<EmployeeEditState> {
  const { profile } = await getCurrentSession();
  if (!profile || profile.role !== "admin" || profile.status !== "aktif") {
    return { error: "Hanya admin aktif yang dapat mengubah data karyawan." };
  }

  const targetId = String(formData.get("employee_id") ?? "").trim();
  const fullName = sanitizeText(formData.get("full_name"), 120);
  const whatsappNumber = normalizeSafeWhatsapp(formData.get("whatsapp_number"));
  const status = String(formData.get("status") ?? "") as AccountStatus;

  if (!isValidUuid(targetId) || fullName.length < 2) {
    return { error: "Nama karyawan minimal 2 karakter." };
  }
  if (!isValidWhatsapp(whatsappNumber)) {
    return { error: "Nomor WhatsApp harus angka valid (10–17 digit)." };
  }
  if (status !== "menunggu" && status !== "aktif" && status !== "nonaktif") {
    return { error: "Status akun tidak valid." };
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return { error: "Koneksi database tidak tersedia." };

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      whatsapp_number: whatsappNumber,
      status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", targetId)
    .eq("role", "karyawan");

  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/karyawan");
  revalidatePath("/admin/users");
  return { success: "Data karyawan berhasil diperbarui." };
}
