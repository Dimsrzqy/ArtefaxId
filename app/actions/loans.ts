"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentSession } from "@/lib/supabase/auth";
import { isValidUuid, sanitizeText } from "@/lib/security/validate";

export interface LoanActionState {
  error?: string;
  success?: string;
}

export async function createLoanAction(
  _prevState: LoanActionState,
  formData: FormData
): Promise<LoanActionState> {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.status !== "aktif") {
    return { error: "Sesi aktif diperlukan untuk mencatat barang dibawa." };
  }

  const itemId = String(formData.get("item_id") ?? "").trim();
  const eventId = String(formData.get("event_id") ?? "").trim();
  const qty = Number(formData.get("qty") ?? "0");
  const requestedEmployeeId = String(formData.get("employee_id") ?? "").trim();

  if (!isValidUuid(itemId) || !Number.isFinite(qty) || qty < 1 || qty > 10000) {
    return { error: "Pilih barang dan masukkan jumlah yang valid (minimal 1)." };
  }
  if (eventId && !isValidUuid(eventId)) {
    return { error: "ID event tidak valid." };
  }
  if (requestedEmployeeId && !isValidUuid(requestedEmployeeId)) {
    return { error: "ID karyawan tidak valid." };
  }

  const isAdmin = profile.role === "admin";
  const employeeId = isAdmin && requestedEmployeeId ? requestedEmployeeId : user.id;

  const supabase = isAdmin
    ? createAdminClient() ?? (await createClient())
    : await createClient();

  if (!supabase) {
    return { error: "Koneksi database tidak tersedia." };
  }

  if (!isAdmin && eventId) {
    const { data: assignment } = await supabase
      .from("event_assignments")
      .select("duty")
      .eq("event_id", eventId)
      .eq("employee_id", user.id)
      .maybeSingle<{ duty: string | null }>();

    const isPic = Boolean(
      assignment?.duty && assignment.duty.toUpperCase().includes("PIC")
    );
    if (!isPic) {
      return {
        error:
          "Hanya PIC yang ditunjuk untuk event ini atau admin yang dapat menambahkan barang dibawa.",
      };
    }
  }

  const { error } = await supabase.from("loans").insert({
    item_id: itemId,
    employee_id: employeeId,
    event_id: eventId || null,
    qty: Math.floor(qty),
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/penugasan");
  revalidatePath("/admin/inventori");
  revalidatePath("/admin/peminjaman");
  if (eventId) revalidatePath(`/admin/event/${eventId}`);
  revalidatePath("/karyawan/job");
  revalidatePath("/karyawan/barang");

  return { success: "Barang dibawa berhasil dicatat." };
}

export async function returnLoanAction(formData: FormData) {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.status !== "aktif") {
    return;
  }

  const loanId = String(formData.get("loan_id") ?? "").trim();
  const itemId = String(formData.get("item_id") ?? "").trim();
  const eventId = String(formData.get("event_id") ?? "").trim();
  const condition = String(formData.get("return_condition") ?? "baik").trim();
  const notes = sanitizeText(formData.get("return_notes"), 500);

  if (!isValidUuid(loanId) || (condition !== "baik" && condition !== "rusak")) {
    return;
  }

  const isAdmin = profile.role === "admin";
  const supabase = isAdmin
    ? createAdminClient() ?? (await createClient())
    : await createClient();
  if (!supabase) return;

  const query = supabase
    .from("loans")
    .update({
      returned_at: new Date().toISOString(),
      return_condition: condition,
      return_notes: notes || null,
      returned_by: user.id,
    })
    .eq("id", loanId);

  if (!isAdmin) {
    query.eq("employee_id", user.id);
  }

  await query;

  if (condition === "rusak" && itemId) {
    const adminClient = createAdminClient();
    if (adminClient) {
      await adminClient
        .from("items")
        .update({ condition: "rusak", updated_at: new Date().toISOString() })
        .eq("id", itemId);
    }
  }

  revalidatePath("/admin");
  revalidatePath("/admin/penugasan");
  revalidatePath("/admin/inventori");
  revalidatePath("/admin/peminjaman");
  if (eventId) revalidatePath(`/admin/event/${eventId}`);
  revalidatePath("/karyawan/job");
  revalidatePath("/karyawan/barang");
}
