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
import {
  findConflictingEvent,
  formatWibTimeRange,
  isEventFinished,
  type ScheduledEventWindow,
} from "@/lib/schedule";
import { syncExpiredEventsStatus } from "@/lib/supabase/events-sync";
import {
  extractChecklistFallback,
  mergeChecklistMarker,
  mergeEventNotesAndExternalItems,
  splitEventNotesAndExternalItems,
} from "@/lib/external-items";
import {
  deleteExternalItemFromEvent,
  insertExternalItemsForEvent,
} from "@/lib/supabase/external-items-db";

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

  const startsAt = toWibIso(startsAtRaw);
  const endsAt = toWibIso(endsAtRaw);
  if (!startsAt || !endsAt) {
    return { error: "Format tanggal dan jam tidak valid." };
  }

  if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
    return { error: "Waktu selesai harus lebih akhir dari waktu mulai." };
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
  revalidatePath("/admin/penugasan");
  revalidatePath("/admin/klien");
  revalidatePath("/admin/keuangan");
  revalidatePath("/karyawan/job");

  return {
    success:
      "Event berhasil ditambahkan. Lanjutkan penugasan kru melalui menu Penugasan.",
  };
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
  revalidatePath("/admin/penugasan");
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
  revalidatePath("/admin/penugasan");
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

  if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
    return { error: "Waktu selesai harus lebih akhir dari waktu mulai." };
  }

  const resolvedStatus = ["terjadwal", "berlangsung", "selesai", "dibatalkan"].includes(
    status
  )
    ? status
    : "terjadwal";

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return { error: "Koneksi database tidak tersedia." };

  await syncExpiredEventsStatus(supabase);

  const effectiveUpdateStatus =
    resolvedStatus !== "dibatalkan" &&
    new Date(endsAt).getTime() <= Date.now()
      ? "selesai"
      : resolvedStatus;

  if (effectiveUpdateStatus !== "dibatalkan" && effectiveUpdateStatus !== "selesai") {
    const { data: assignedRows } = await supabase
      .from("event_assignments")
      .select("employee_id, profiles (full_name)")
      .eq("event_id", eventId)
      .returns<{ employee_id: string; profiles: { full_name: string } | null }[]>();

    const assignedEmployeeIds = (assignedRows ?? []).map((r) => r.employee_id);
    if (assignedEmployeeIds.length > 0) {
      const { data: otherAssignments } = await supabase
        .from("event_assignments")
        .select(
          "employee_id, events (id, title, location_name, starts_at, ends_at, status)"
        )
        .in("employee_id", assignedEmployeeIds)
        .neq("event_id", eventId)
        .returns<
          { employee_id: string; events: ScheduledEventWindow | null }[]
        >();

      const nameById = new Map(
        (assignedRows ?? []).map((r) => [
          r.employee_id,
          r.profiles?.full_name ?? "Karyawan",
        ])
      );
      const eventsByEmp = new Map<string, ScheduledEventWindow[]>();
      for (const row of otherAssignments ?? []) {
        if (!row.events) continue;
        const list = eventsByEmp.get(row.employee_id) ?? [];
        list.push(row.events);
        eventsByEmp.set(row.employee_id, list);
      }

      for (const empId of assignedEmployeeIds) {
        const conflict = findConflictingEvent(
          { id: eventId, starts_at: startsAt, ends_at: endsAt },
          eventsByEmp.get(empId) ?? []
        );
        if (conflict) {
          const empName = nameById.get(empId) ?? "Karyawan";
          return {
            error: `Jadwal bentrok untuk ${empName}: sudah ditugaskan di "${conflict.title}" (${formatWibTimeRange(conflict.starts_at, conflict.ends_at)}).`,
          };
        }
      }
    }
  }

  const { data: existingEventRow } = await supabase
    .from("events")
    .select("notes")
    .eq("id", eventId)
    .maybeSingle<{ notes: string | null }>();
  const { fallbackItems } = splitEventNotesAndExternalItems(
    existingEventRow?.notes
  );
  const existingCheck = extractChecklistFallback(existingEventRow?.notes);
  const preservedNotes = mergeChecklistMarker(
    mergeEventNotesAndExternalItems(notes || null, fallbackItems),
    existingCheck
  );

  const { error } = await supabase
    .from("events")
    .update({
      title,
      location_name: locationName,
      shareloc_url: sharelocUrl || null,
      starts_at: startsAt,
      ends_at: endsAt,
      status: effectiveUpdateStatus,
      notes: preservedNotes,
      updated_at: new Date().toISOString(),
    })
    .eq("id", eventId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/event");
  revalidatePath(`/admin/event/${eventId}`);
  revalidatePath("/admin/penugasan");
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
  const singleEmployeeId = String(formData.get("employee_id") ?? "").trim();
  const multiEmployeeIds = formData
    .getAll("employee_ids")
    .map((v) => String(v).trim())
    .filter(Boolean);
  const rawDuty = sanitizeText(formData.get("duty"), 120);
  const rawPicEmployeeId = String(formData.get("pic_employee_id") ?? "").trim();

  const rawInventoryJson = String(
    formData.get("inventory_items_json") ?? ""
  ).trim();
  const rawExternalJson = String(
    formData.get("external_items_json") ?? ""
  ).trim();

  const inventoryItems: { item_id: string; qty: number }[] = [];
  if (rawInventoryJson) {
    try {
      const parsed = JSON.parse(rawInventoryJson);
      if (Array.isArray(parsed)) {
        for (const row of parsed) {
          const id = String(row?.item_id ?? "").trim();
          const qty = Math.floor(Number(row?.qty ?? 0));
          if (isValidUuid(id) && Number.isFinite(qty) && qty > 0 && qty <= 10000) {
            const existing = inventoryItems.find((i) => i.item_id === id);
            if (existing) {
              existing.qty += qty;
            } else {
              inventoryItems.push({ item_id: id, qty });
            }
          }
        }
      }
    } catch {
      return { error: "Data barang inventori tidak valid." };
    }
  }

  const externalItems: { name: string; qty: number; note: string | null }[] = [];
  if (rawExternalJson) {
    try {
      const parsed = JSON.parse(rawExternalJson);
      if (Array.isArray(parsed)) {
        for (const row of parsed) {
          const name = sanitizeText(row?.name, 140);
          const qty = Math.floor(Number(row?.qty ?? 1));
          const note = sanitizeText(row?.note, 140);
          if (name && Number.isFinite(qty) && qty > 0 && qty <= 10000) {
            externalItems.push({
              name,
              qty,
              note: note || null,
            });
          }
        }
      }
    } catch {
      return { error: "Data barang luar inventori tidak valid." };
    }
  }

  const employeeIdSet = new Set<string>();
  if (singleEmployeeId) employeeIdSet.add(singleEmployeeId);
  for (const id of multiEmployeeIds) employeeIdSet.add(id);

  const employeeIds = Array.from(employeeIdSet);

  if (!isValidUuid(eventId)) {
    return { error: "Pilih event yang valid terlebih dahulu." };
  }

  if (
    employeeIds.length === 0 &&
    inventoryItems.length === 0 &&
    externalItems.length === 0
  ) {
    return {
      error: "Pilih minimal satu karyawan atau tambahkan alat yang akan dibawa.",
    };
  }

  if (employeeIds.some((id) => !isValidUuid(id))) {
    return { error: "ID karyawan tidak valid." };
  }

  let picEmployeeId: string | null = null;
  if (rawPicEmployeeId) {
    if (!isValidUuid(rawPicEmployeeId) || !employeeIdSet.has(rawPicEmployeeId)) {
      return {
        error: "PIC Barang harus dipilih dari daftar karyawan yang ditugaskan.",
      };
    }
    picEmployeeId = rawPicEmployeeId;
  } else if (employeeIds.length === 1 && rawDuty === "PIC Barang") {
    picEmployeeId = employeeIds[0];
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return { error: "Koneksi database tidak tersedia." };

  await syncExpiredEventsStatus(supabase);

  const { data: targetEvent, error: targetEventError } = await supabase
    .from("events")
    .select("id, title, location_name, starts_at, ends_at, status")
    .eq("id", eventId)
    .single<ScheduledEventWindow>();

  if (targetEventError || !targetEvent) {
    return { error: "Event tidak ditemukan." };
  }

  if (targetEvent.status === "dibatalkan") {
    return { error: "Event yang sudah dibatalkan tidak dapat diberi penugasan." };
  }

  if (isEventFinished(targetEvent)) {
    return {
      error:
        "Waktu akhir event ini sudah selesai sehingga tidak dapat ditambahkan penugasan baru.",
    };
  }

  if (employeeIds.length > 0) {
    const [profilesRes, existingAssignmentsRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, role, status")
        .in("id", employeeIds)
        .returns<
          { id: string; full_name: string; role: string; status: string }[]
        >(),
      supabase
        .from("event_assignments")
        .select(
          "event_id, employee_id, events (id, title, location_name, starts_at, ends_at, status)"
        )
        .in("employee_id", employeeIds)
        .returns<
          {
            event_id: string;
            employee_id: string;
            events: ScheduledEventWindow | null;
          }[]
        >(),
    ]);

    const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
    for (const empId of employeeIds) {
      const emp = profileMap.get(empId);
      if (!emp || emp.status !== "aktif") {
        return {
          error: "Karyawan yang dipilih tidak aktif atau tidak ditemukan.",
        };
      }
    }

    const assignmentsByEmp = new Map<
      string,
      { event_id: string; event: ScheduledEventWindow | null }[]
    >();
    for (const row of existingAssignmentsRes.data ?? []) {
      const list = assignmentsByEmp.get(row.employee_id) ?? [];
      list.push({ event_id: row.event_id, event: row.events });
      assignmentsByEmp.set(row.employee_id, list);
    }

    for (const empId of employeeIds) {
      const empName = profileMap.get(empId)?.full_name ?? "Karyawan";
      const empRows = assignmentsByEmp.get(empId) ?? [];

      if (empRows.some((r) => r.event_id === eventId)) {
        return {
          error: `${empName} sudah ditugaskan pada event "${targetEvent.title}".`,
        };
      }

      const otherEvents = empRows
        .map((r) => r.event)
        .filter((ev): ev is ScheduledEventWindow => ev !== null);

      const conflict = findConflictingEvent(targetEvent, otherEvents);
      if (conflict) {
        return {
          error: `${empName} bentrok jadwal dengan "${conflict.title}" di ${conflict.location_name} (${formatWibTimeRange(conflict.starts_at, conflict.ends_at)}). Pilih karyawan lain atau pastikan jam mulai dan selesai tidak beririsan.`,
        };
      }
    }
  }

  if (inventoryItems.length > 0) {
    const requestedIds = inventoryItems.map((i) => i.item_id);
    const [itemsDataRes, activeLoansRes] = await Promise.all([
      supabase
        .from("items")
        .select("id, name, total_qty, condition")
        .in("id", requestedIds)
        .returns<
          {
            id: string;
            name: string;
            total_qty: number;
            condition: "baik" | "rusak";
          }[]
        >(),
      supabase
        .from("loans")
        .select("item_id, qty")
        .in("item_id", requestedIds)
        .is("returned_at", null)
        .returns<{ item_id: string; qty: number }[]>(),
    ]);

    const itemById = new Map((itemsDataRes.data ?? []).map((i) => [i.id, i]));
    const outQtyById = new Map<string, number>();
    for (const loan of activeLoansRes.data ?? []) {
      outQtyById.set(loan.item_id, (outQtyById.get(loan.item_id) ?? 0) + loan.qty);
    }

    for (const req of inventoryItems) {
      const item = itemById.get(req.item_id);
      if (!item) {
        return { error: "Salah satu barang inventori tidak ditemukan." };
      }
      if (item.condition === "rusak") {
        return {
          error: `Barang "${item.name}" berstatus rusak dan tidak dapat dibawa.`,
        };
      }
      const avail = Math.max(item.total_qty - (outQtyById.get(item.id) ?? 0), 0);
      if (req.qty > avail) {
        return {
          error: `Stok "${item.name}" tidak mencukupi (diminta ${req.qty}, tersedia ${avail}).`,
        };
      }
    }
  }

  if (employeeIds.length > 0) {
    if (picEmployeeId) {
      await supabase
        .from("event_assignments")
        .update({ duty: "Kru" })
        .eq("event_id", eventId)
        .ilike("duty", "%PIC%");
    }

    const { error } = await supabase.from("event_assignments").insert(
      employeeIds.map((employeeId) => ({
        event_id: eventId,
        employee_id: employeeId,
        duty: employeeId === picEmployeeId ? "PIC Barang" : "Kru",
      }))
    );

    if (error) {
      if (error.code === "23505") {
        return { error: "Karyawan tersebut sudah ditugaskan di event ini." };
      }
      return { error: error.message };
    }
  }

  if (inventoryItems.length > 0) {
    let loanHolderId = picEmployeeId ?? null;
    if (!loanHolderId) {
      const { data: currentTeam } = await supabase
        .from("event_assignments")
        .select("employee_id, duty")
        .eq("event_id", eventId)
        .returns<{ employee_id: string; duty: string | null }[]>();

      const existingPic = (currentTeam ?? []).find(
        (r) => r.duty && r.duty.toUpperCase().includes("PIC")
      );
      loanHolderId =
        existingPic?.employee_id ??
        currentTeam?.[0]?.employee_id ??
        employeeIds[0] ??
        user.id;
    }

    const { error: loanErr } = await supabase.from("loans").insert(
      inventoryItems.map((req) => ({
        item_id: req.item_id,
        employee_id: loanHolderId,
        event_id: eventId,
        qty: req.qty,
      }))
    );

    if (loanErr) {
      return { error: loanErr.message };
    }
  }

  if (externalItems.length > 0) {
    const extRes = await insertExternalItemsForEvent(
      supabase,
      eventId,
      externalItems
    );
    if (extRes.error) {
      return { error: extRes.error };
    }
  }

  revalidatePath("/admin");
  revalidatePath("/admin/event");
  revalidatePath(`/admin/event/${eventId}`);
  revalidatePath("/admin/penugasan");
  revalidatePath("/admin/inventori");
  revalidatePath("/admin/peminjaman");
  revalidatePath("/karyawan/job");
  revalidatePath("/karyawan/barang");

  const totalEquip = inventoryItems.length + externalItems.length;
  if (employeeIds.length > 0 && totalEquip > 0) {
    return {
      success: `Penugasan ${employeeIds.length} karyawan dan ${totalEquip} alat berhasil disimpan.`,
    };
  }
  if (totalEquip > 0) {
    return { success: `${totalEquip} alat berhasil ditambahkan ke penugasan.` };
  }
  return {
    success:
      employeeIds.length === 1
        ? "Karyawan berhasil ditugaskan ke event."
        : `${employeeIds.length} karyawan berhasil ditugaskan ke event.`,
  };
}

export async function removeEventAssignmentAction(formData: FormData) {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return;
  }

  const assignmentId = String(formData.get("assignment_id") ?? "").trim();
  const eventId = String(formData.get("event_id") ?? "").trim();
  if (!isValidUuid(assignmentId)) return;

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return;

  await supabase.from("event_assignments").delete().eq("id", assignmentId);

  revalidatePath("/admin/event");
  if (isValidUuid(eventId)) {
    revalidatePath(`/admin/event/${eventId}`);
  }
  revalidatePath("/admin/penugasan");
  revalidatePath("/karyawan/job");
}

export async function removeAllEventAssignmentsAction(formData: FormData) {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return;
  }

  const eventId = String(formData.get("event_id") ?? "").trim();
  if (!isValidUuid(eventId)) return;

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return;

  await supabase.from("event_assignments").delete().eq("event_id", eventId);
  await supabase
    .from("loans")
    .delete()
    .eq("event_id", eventId)
    .is("returned_at", null);
  await supabase
    .from("loans")
    .update({ event_id: null })
    .eq("event_id", eventId)
    .not("returned_at", "is", null);
  await supabase.from("event_external_items").delete().eq("event_id", eventId);

  const { data: ev } = await supabase
    .from("events")
    .select("notes")
    .eq("id", eventId)
    .maybeSingle<{ notes: string | null }>();
  if (ev?.notes) {
    const { cleanNotes } = splitEventNotesAndExternalItems(ev.notes);
    if (cleanNotes !== ev.notes) {
      await supabase
        .from("events")
        .update({
          notes: cleanNotes,
          updated_at: new Date().toISOString(),
        })
        .eq("id", eventId);
    }
  }

  revalidatePath("/admin");
  revalidatePath("/admin/event");
  revalidatePath(`/admin/event/${eventId}`);
  revalidatePath("/admin/penugasan");
  revalidatePath("/admin/inventori");
  revalidatePath("/admin/peminjaman");
  revalidatePath("/karyawan/job");
  revalidatePath("/karyawan/barang");
}

export async function addEventExternalItemAction(
  _prevState: EventActionState,
  formData: FormData
): Promise<EventActionState> {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return { error: "Hanya admin aktif yang dapat menambahkan alat." };
  }

  const eventId = String(formData.get("event_id") ?? "").trim();
  const name = sanitizeText(formData.get("name"), 140);
  const qty = Math.floor(Number(formData.get("qty") ?? "1"));
  const note = sanitizeText(formData.get("note"), 140);

  if (!isValidUuid(eventId) || !name || !Number.isFinite(qty) || qty < 1 || qty > 10000) {
    return { error: "Masukkan nama barang dan jumlah minimal 1." };
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return { error: "Koneksi database tidak tersedia." };

  const res = await insertExternalItemsForEvent(supabase, eventId, [
    { name, qty, note: note || null },
  ]);
  if (res.error) return { error: res.error };

  revalidatePath("/admin/penugasan");
  revalidatePath(`/admin/event/${eventId}`);
  revalidatePath("/karyawan/job");
  return { success: "Barang tambahan berhasil dicatat." };
}

export async function removeEventExternalItemAction(formData: FormData) {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return;
  }

  const eventId = String(formData.get("event_id") ?? "").trim();
  const externalItemId = String(formData.get("external_item_id") ?? "").trim();
  if (!isValidUuid(eventId) || !externalItemId) return;

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return;

  await deleteExternalItemFromEvent(supabase, eventId, externalItemId);

  revalidatePath("/admin/penugasan");
  revalidatePath(`/admin/event/${eventId}`);
  revalidatePath("/karyawan/job");
}

export async function removeEventLoanAction(formData: FormData) {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return;
  }

  const loanId = String(formData.get("loan_id") ?? "").trim();
  const eventId = String(formData.get("event_id") ?? "").trim();
  if (!isValidUuid(loanId)) return;

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return;

  await supabase
    .from("loans")
    .delete()
    .eq("id", loanId)
    .is("returned_at", null);

  revalidatePath("/admin");
  revalidatePath("/admin/penugasan");
  revalidatePath("/admin/inventori");
  revalidatePath("/admin/peminjaman");
  if (isValidUuid(eventId)) {
    revalidatePath(`/admin/event/${eventId}`);
  }
  revalidatePath("/karyawan/job");
  revalidatePath("/karyawan/barang");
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
    (type !== "masuk" && type !== "keluar") ||
    !category ||
    !description ||
    amount <= 0
  ) {
    return {
      error: "Lengkapi kategori, deskripsi, dan nominal lebih dari Rp 0.",
    };
  }

  if (type === "masuk" && !isValidUuid(eventId)) {
    return { error: "Pilih event yang valid untuk transaksi uang masuk." };
  }

  if (eventId && !isValidUuid(eventId)) {
    return { error: "Event yang dipilih tidak valid." };
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return { error: "Koneksi database tidak tersedia." };

  const { error } = await supabase.from("event_transactions").insert({
    event_id: eventId || null,
    type,
    category,
    description,
    amount,
    transaction_date: transactionDate || new Date().toISOString().slice(0, 10),
    recorded_by: user.id,
  });

  if (error) {
    if (error.code === "23502" && error.message.includes("event_id")) {
      return {
        error:
          "Pengeluaran tanpa event memerlukan update skema database: jalankan `alter table public.event_transactions alter column event_id drop not null;` di Supabase SQL Editor.",
      };
    }
    return { error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/keuangan");
  revalidatePath("/admin/pengeluaran");
  if (isValidUuid(eventId)) {
    revalidatePath(`/admin/event/${eventId}`);
  }
  return {
    success:
      type === "masuk"
        ? "Uang masuk event berhasil dicatat."
        : "Pengeluaran event berhasil dicatat.",
  };
}

export async function deleteEventTransactionAction(formData: FormData) {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return;
  }

  const transactionId = String(formData.get("transaction_id") ?? "").trim();
  const eventId = String(formData.get("event_id") ?? "").trim();
  if (!isValidUuid(transactionId)) return;

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return;

  await supabase.from("event_transactions").delete().eq("id", transactionId);

  revalidatePath("/admin");
  revalidatePath("/admin/keuangan");
  revalidatePath("/admin/pengeluaran");
  if (isValidUuid(eventId)) {
    revalidatePath(`/admin/event/${eventId}`);
  }
}
