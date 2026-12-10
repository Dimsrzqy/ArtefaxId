"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentSession } from "@/lib/supabase/auth";
import {
  escapeIlikePattern,
  isSafeHttpsUrl,
  isValidUuid,
  normalizeSafeWhatsapp,
  sanitizeText,
} from "@/lib/security/validate";

export interface EventActionState {
  error?: string;
  success?: string;
}

function toWibIso(localDateTime: string): string | null {
  const trimmed = localDateTime.trim();
  if (!trimmed) return null;
  const normalized =
    trimmed.length === 16 ? `${trimmed}:00+07:00` : `${trimmed}+07:00`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function parseRupiahNumber(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, "");
  return digits ? Number(digits) : 0;
}

export async function createEventAction(
  _prevState: EventActionState,
  formData: FormData
): Promise<EventActionState> {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return { error: "Hanya admin aktif yang dapat menambahkan event." };
  }

  const title = sanitizeText(formData.get("title"), 150);
  const locationName = sanitizeText(formData.get("location_name"), 200);
  const sharelocUrl = sanitizeText(formData.get("shareloc_url"), 500);
  const startsAtRaw = String(formData.get("starts_at") ?? "");
  const endsAtRaw = String(formData.get("ends_at") ?? "");
  const clientName = sanitizeText(formData.get("client_name"), 120);
  const clientWhatsapp = normalizeSafeWhatsapp(formData.get("client_whatsapp"));
  const picEmployeeId = sanitizeText(formData.get("pic_employee_id"), 64);
  const notes = sanitizeText(formData.get("notes"), 1000);
  const initialIncome = parseRupiahNumber(
    String(formData.get("initial_income") ?? "")
  );
  const initialIncomeNote =
    sanitizeText(formData.get("initial_income_note"), 200) ||
    `Pembayaran awal event ${title}`;

  if (!title || !locationName || !startsAtRaw || !endsAtRaw) {
    return {
      error: "Judul event, lokasi, waktu mulai, dan waktu selesai wajib diisi.",
    };
  }

  if (sharelocUrl && !isSafeHttpsUrl(sharelocUrl)) {
    return { error: "Link sharelok harus berupa URL https:// yang valid." };
  }

  if (picEmployeeId && !isValidUuid(picEmployeeId)) {
    return { error: "ID PIC karyawan tidak valid." };
  }

  const startsAt = toWibIso(startsAtRaw);
  const endsAt = toWibIso(endsAtRaw);
  if (!startsAt || !endsAt) {
    return { error: "Format tanggal dan jam tidak valid." };
  }

  if (new Date(endsAt).getTime() < new Date(startsAt).getTime()) {
    return { error: "Waktu selesai tidak boleh lebih awal dari waktu mulai." };
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) {
    return { error: "Koneksi database tidak tersedia." };
  }

  let resolvedClientId: string | null = null;
  if (clientName) {
    const { data: existingClient } = await supabase
      .from("clients")
      .select("id")
      .ilike("name", escapeIlikePattern(clientName))
      .limit(1)
      .maybeSingle<{ id: string }>();

    if (existingClient) {
      resolvedClientId = existingClient.id;
      if (clientWhatsapp) {
        await supabase
          .from("clients")
          .update({ contact: clientWhatsapp })
          .eq("id", existingClient.id);
      }
    } else {
      const { data: newClient } = await supabase
        .from("clients")
        .insert({
          name: clientName,
          contact: clientWhatsapp || null,
          is_active: true,
        })
        .select("id")
        .single<{ id: string }>();
      resolvedClientId = newClient?.id ?? null;
    }
  }

  const { data: createdEvent, error: insertError } = await supabase
    .from("events")
    .insert({
      title,
      location_name: locationName,
      shareloc_url: sharelocUrl || null,
      starts_at: startsAt,
      ends_at: endsAt,
      client_id: resolvedClientId,
      notes: notes || null,
      status: "terjadwal",
      created_by: user.id,
    })
    .select("id")
    .single<{ id: string }>();

  if (insertError || !createdEvent) {
    return { error: insertError?.message ?? "Gagal menyimpan event." };
  }

  const employeeIdSet = new Set(
    formData
      .getAll("employee_ids")
      .map((v) => String(v).trim())
      .filter((id) => isValidUuid(id))
  );
  if (picEmployeeId) {
    employeeIdSet.add(picEmployeeId);
  }

  const employeeIds = Array.from(employeeIdSet);
  if (employeeIds.length > 0) {
    await supabase.from("event_assignments").insert(
      employeeIds.map((employeeId) => ({
        event_id: createdEvent.id,
        employee_id: employeeId,
        duty: employeeId === picEmployeeId ? "PIC Barang" : "Kru",
      }))
    );
  }

  if (initialIncome > 0) {
    await supabase.from("event_transactions").insert({
      event_id: createdEvent.id,
      type: "masuk",
      category: "Uang Masuk Event",
      description: initialIncomeNote,
      amount: initialIncome,
      recorded_by: user.id,
    });
  }

  revalidatePath("/admin");
  revalidatePath("/admin/event");
  revalidatePath("/admin/klien");
  revalidatePath("/admin/keuangan");
  revalidatePath("/karyawan/job");

  return { success: "Event berhasil ditambahkan." };
}

export async function updateEventStatusAction(formData: FormData) {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return;
  }

  const eventId = String(formData.get("event_id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  if (
    !eventId ||
    !["terjadwal", "berlangsung", "selesai", "dibatalkan"].includes(status)
  ) {
    return;
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return;

  await supabase
    .from("events")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", eventId);

  revalidatePath("/admin");
  revalidatePath("/admin/event");
  revalidatePath(`/admin/event/${eventId}`);
  revalidatePath("/karyawan/job");
}

export async function deleteEventAction(formData: FormData) {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return;
  }

  const eventId = String(formData.get("event_id") ?? "").trim();
  if (!isValidUuid(eventId)) return;

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return;

  await supabase.from("events").delete().eq("id", eventId);

  revalidatePath("/admin");
  revalidatePath("/admin/event");
  revalidatePath("/admin/keuangan");
  revalidatePath("/karyawan/job");
}

export async function updateEventAction(
  _prevState: EventActionState,
  formData: FormData
): Promise<EventActionState> {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return { error: "Hanya admin aktif yang dapat mengubah event." };
  }

  const eventId = String(formData.get("event_id") ?? "").trim();
  const title = sanitizeText(formData.get("title"), 150);
  const locationName = sanitizeText(formData.get("location_name"), 200);
  const sharelocUrl = sanitizeText(formData.get("shareloc_url"), 500);
  const startsAtRaw = String(formData.get("starts_at") ?? "");
  const endsAtRaw = String(formData.get("ends_at") ?? "");
  const status = String(formData.get("status") ?? "terjadwal").trim();
  const notes = sanitizeText(formData.get("notes"), 1000);

  if (
    !isValidUuid(eventId) ||
    !title ||
    !locationName ||
    !startsAtRaw ||
    !endsAtRaw
  ) {
    return {
      error: "Judul event, lokasi, waktu mulai, dan waktu selesai wajib diisi.",
    };
  }

  if (sharelocUrl && !isSafeHttpsUrl(sharelocUrl)) {
    return { error: "Link sharelok harus berupa URL https:// yang valid." };
  }

  const startsAt = toWibIso(startsAtRaw);
  const endsAt = toWibIso(endsAtRaw);
  if (!startsAt || !endsAt) {
    return { error: "Format tanggal dan jam tidak valid." };
  }

  if (new Date(endsAt).getTime() < new Date(startsAt).getTime()) {
    return { error: "Waktu selesai tidak boleh lebih awal dari waktu mulai." };
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return { error: "Koneksi database tidak tersedia." };

  const { error } = await supabase
    .from("events")
    .update({
      title,
      location_name: locationName,
      shareloc_url: sharelocUrl || null,
      starts_at: startsAt,
      ends_at: endsAt,
      status: ["terjadwal", "berlangsung", "selesai", "dibatalkan"].includes(status)
        ? status
        : "terjadwal",
      notes: notes || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", eventId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/event");
  revalidatePath(`/admin/event/${eventId}`);
  revalidatePath("/karyawan/job");
  return { success: "Perubahan event berhasil disimpan." };
}

export async function addEventAssignmentAction(
  _prevState: EventActionState,
  formData: FormData
): Promise<EventActionState> {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return { error: "Hanya admin aktif yang dapat menugaskan karyawan." };
  }

  const eventId = String(formData.get("event_id") ?? "").trim();
  const employeeId = String(formData.get("employee_id") ?? "").trim();
  const duty = String(formData.get("duty") ?? "").trim();

  if (!eventId || !employeeId) {
    return { error: "Pilih karyawan terlebih dahulu." };
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return { error: "Koneksi database tidak tersedia." };

  const { error } = await supabase.from("event_assignments").insert({
    event_id: eventId,
    employee_id: employeeId,
    duty: duty || null,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "Karyawan tersebut sudah ditugaskan di event ini." };
    }
    return { error: error.message };
  }

  revalidatePath(`/admin/event/${eventId}`);
  revalidatePath("/karyawan/job");
  return { success: "Karyawan berhasil ditugaskan ke event." };
}

export async function removeEventAssignmentAction(formData: FormData) {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return;
  }

  const assignmentId = String(formData.get("assignment_id") ?? "").trim();
  const eventId = String(formData.get("event_id") ?? "").trim();
  if (!assignmentId || !eventId) return;

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return;

  await supabase.from("event_assignments").delete().eq("id", assignmentId);

  revalidatePath(`/admin/event/${eventId}`);
  revalidatePath("/karyawan/job");
}

export async function addEventTransactionAction(
  _prevState: EventActionState,
  formData: FormData
): Promise<EventActionState> {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return { error: "Hanya admin aktif yang dapat mencatat keuangan event." };
  }

  const eventId = String(formData.get("event_id") ?? "").trim();
  const type = String(formData.get("type") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const amount = parseRupiahNumber(String(formData.get("amount") ?? ""));
  const transactionDate = String(formData.get("transaction_date") ?? "").trim();

  if (
    !eventId ||
    (type !== "masuk" && type !== "keluar") ||
    !category ||
    !description ||
    amount <= 0
  ) {
    return {
      error: "Lengkapi kategori, deskripsi, dan nominal lebih dari Rp 0.",
    };
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return { error: "Koneksi database tidak tersedia." };

  const { error } = await supabase.from("event_transactions").insert({
    event_id: eventId,
    type,
    category,
    description,
    amount,
    transaction_date: transactionDate || new Date().toISOString().slice(0, 10),
    recorded_by: user.id,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/keuangan");
  revalidatePath(`/admin/event/${eventId}`);
  return {
    success:
      type === "masuk"
        ? "Uang masuk event berhasil dicatat."
        : "Pengeluaran event berhasil dicatat.",
  };
}
