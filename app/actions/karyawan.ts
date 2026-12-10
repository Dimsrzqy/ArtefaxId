"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentSession, type AccountStatus } from "@/lib/supabase/auth";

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

function normalizeWhatsappNumber(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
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
  const fullName = String(formData.get("full_name") ?? "").trim();
  const whatsappNumber = normalizeWhatsappNumber(
    String(formData.get("whatsapp_number") ?? "").trim()
  );
  const status = String(formData.get("status") ?? "") as AccountStatus;

  if (!targetId || !fullName) {
    return { error: "Nama karyawan wajib diisi." };
  }
  if (whatsappNumber.length < 10) {
    return { error: "Nomor WhatsApp minimal 10 digit." };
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
