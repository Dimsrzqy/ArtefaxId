"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentSession } from "@/lib/supabase/auth";
import { isValidUuid, sanitizeText } from "@/lib/security/validate";
import {
  setExternalReadyState,
  setExternalReturnedState,
  setLoanReadyState,
} from "@/lib/supabase/checklist-db";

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
  const rawItemsJson = String(formData.get("items_json") ?? "").trim();
  const eventId = String(formData.get("event_id") ?? "").trim();
  const qty = Number(formData.get("qty") ?? "0");
  const requestedEmployeeId = String(formData.get("employee_id") ?? "").trim();

  const requestedItems: { item_id: string; qty: number }[] = [];
  if (rawItemsJson) {
    try {
      const parsed = JSON.parse(rawItemsJson);
      if (Array.isArray(parsed)) {
        for (const row of parsed) {
          const id = String(row?.item_id ?? "").trim();
          const q = Math.floor(Number(row?.qty ?? 0));
          if (isValidUuid(id) && Number.isFinite(q) && q >= 1 && q <= 10000) {
            const existing = requestedItems.find((i) => i.item_id === id);
            if (existing) {
              existing.qty += q;
            } else {
              requestedItems.push({ item_id: id, qty: q });
            }
          }
        }
      }
    } catch {
      return { error: "Daftar barang yang dipilih tidak valid." };
    }
  } else if (isValidUuid(itemId) && Number.isFinite(qty) && qty >= 1 && qty <= 10000) {
    requestedItems.push({ item_id: itemId, qty: Math.floor(qty) });
  }

  if (requestedItems.length === 0) {
    return { error: "Pilih minimal satu barang dengan jumlah valid (minimal 1)." };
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

  const { error } = await supabase.from("loans").insert(
    requestedItems.map((req) => ({
      item_id: req.item_id,
      employee_id: employeeId,
      event_id: eventId || null,
      qty: req.qty,
    }))
  );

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

  return {
    success:
      requestedItems.length === 1
        ? "Barang dibawa berhasil dicatat."
        : `${requestedItems.length} barang dibawa berhasil dicatat.`,
  };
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

function revalidateEventEquipmentPaths(eventId: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/penugasan");
  revalidatePath("/admin/inventori");
  revalidatePath("/admin/peminjaman");
  revalidatePath(`/admin/event/${eventId}`);
  revalidatePath("/karyawan/job");
  revalidatePath("/karyawan/barang");
}

async function authorizeEventChecklistOperator(
  eventId: string
): Promise<
  | {
      ok: true;
      userId: string;
      supabase: NonNullable<ReturnType<typeof createAdminClient>>;
    }
  | { ok: false; error: string }
> {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.status !== "aktif") {
    return { ok: false, error: "Sesi aktif diperlukan." };
  }
  if (!isValidUuid(eventId)) {
    return { ok: false, error: "ID event tidak valid." };
  }

  const isAdmin = profile.role === "admin";
  const adminClient = createAdminClient();
  const userClient = await createClient();
  const supabase = isAdmin ? adminClient ?? userClient : adminClient ?? userClient;

  if (!supabase) {
    return { ok: false, error: "Koneksi database tidak tersedia." };
  }

  if (!isAdmin) {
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
        ok: false,
        error: "Hanya PIC Barang event ini atau admin yang dapat mencentang alat.",
      };
    }
  }

  return { ok: true, userId: user.id, supabase };
}

export async function toggleEventEquipmentReadyAction(input: {
  eventId: string;
  targetType: "loan" | "external";
  targetId: string;
  ready: boolean;
}): Promise<{ error?: string }> {
  const auth = await authorizeEventChecklistOperator(input.eventId);
  if (!auth.ok) return { error: auth.error };

  const targetId = input.targetId.trim();
  if (!targetId) return { error: "ID barang tidak valid." };

  if (input.targetType === "loan") {
    if (!isValidUuid(targetId)) return { error: "ID pinjaman tidak valid." };
    const res = await setLoanReadyState(auth.supabase, {
      eventId: input.eventId,
      loanId: targetId,
      ready: input.ready,
      userId: auth.userId,
    });
    if (res.error) return res;
  } else {
    const res = await setExternalReadyState(auth.supabase, {
      eventId: input.eventId,
      externalItemId: targetId,
      ready: input.ready,
      userId: auth.userId,
    });
    if (res.error) return res;
  }

  revalidateEventEquipmentPaths(input.eventId);
  return {};
}

export async function returnEventEquipmentAction(input: {
  eventId: string;
  targetType: "loan" | "external";
  targetId: string;
  itemId?: string;
  condition: "baik" | "rusak";
  notes?: string;
}): Promise<{ error?: string }> {
  const auth = await authorizeEventChecklistOperator(input.eventId);
  if (!auth.ok) return { error: auth.error };

  const targetId = input.targetId.trim();
  if (!targetId) return { error: "ID barang tidak valid." };
  const safeCondition = input.condition === "rusak" ? "rusak" : "baik";
  const cleanNotes = sanitizeText(input.notes ?? "", 500);

  if (input.targetType === "loan") {
    if (!isValidUuid(targetId)) return { error: "ID pinjaman tidak valid." };

    const { error } = await auth.supabase
      .from("loans")
      .update({
        returned_at: new Date().toISOString(),
        return_condition: safeCondition,
        return_notes: cleanNotes || null,
        returned_by: auth.userId,
      })
      .eq("id", targetId)
      .eq("event_id", input.eventId);

    if (error) return { error: error.message };

    if (safeCondition === "rusak" && input.itemId && isValidUuid(input.itemId)) {
      await auth.supabase
        .from("items")
        .update({ condition: "rusak", updated_at: new Date().toISOString() })
        .eq("id", input.itemId);
    }
  } else {
    const res = await setExternalReturnedState(auth.supabase, {
      eventId: input.eventId,
      externalItemId: targetId,
      returned: true,
      condition: safeCondition,
      userId: auth.userId,
    });
    if (res.error) return res;
  }

  revalidateEventEquipmentPaths(input.eventId);
  return {};
}

export async function markEventEquipmentReadyBatchAction(input: {
  eventId: string;
  items: { targetType: "loan" | "external"; targetId: string }[];
}): Promise<{ error?: string }> {
  const auth = await authorizeEventChecklistOperator(input.eventId);
  if (!auth.ok) return { error: auth.error };

  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { error: "Pilih minimal satu alat untuk ditandai siap dibawa." };
  }

  for (const item of input.items) {
    const targetId = item.targetId.trim();
    if (!targetId) continue;

    if (item.targetType === "loan") {
      if (!isValidUuid(targetId)) continue;
      const res = await setLoanReadyState(auth.supabase, {
        eventId: input.eventId,
        loanId: targetId,
        ready: true,
        userId: auth.userId,
      });
      if (res.error) return res;
    } else {
      const res = await setExternalReadyState(auth.supabase, {
        eventId: input.eventId,
        externalItemId: targetId,
        ready: true,
        userId: auth.userId,
      });
      if (res.error) return res;
    }
  }

  revalidateEventEquipmentPaths(input.eventId);
  return {};
}

export async function returnEventEquipmentBatchAction(input: {
  eventId: string;
  items: {
    targetType: "loan" | "external";
    targetId: string;
    itemId?: string;
    condition: "baik" | "rusak";
  }[];
}): Promise<{ error?: string }> {
  const auth = await authorizeEventChecklistOperator(input.eventId);
  if (!auth.ok) return { error: auth.error };

  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { error: "Pilih minimal satu alat untuk dikembalikan." };
  }

  const nowIso = new Date().toISOString();

  for (const item of input.items) {
    const targetId = item.targetId.trim();
    if (!targetId) continue;
    const safeCondition = item.condition === "rusak" ? "rusak" : "baik";

    if (item.targetType === "loan") {
      if (!isValidUuid(targetId)) continue;
      const { error } = await auth.supabase
        .from("loans")
        .update({
          returned_at: nowIso,
          return_condition: safeCondition,
          returned_by: auth.userId,
        })
        .eq("id", targetId)
        .eq("event_id", input.eventId);
      if (error) return { error: error.message };

      if (safeCondition === "rusak" && item.itemId && isValidUuid(item.itemId)) {
        await auth.supabase
          .from("items")
          .update({ condition: "rusak", updated_at: nowIso })
          .eq("id", item.itemId);
      }
    } else {
      const res = await setExternalReturnedState(auth.supabase, {
        eventId: input.eventId,
        externalItemId: targetId,
        returned: true,
        condition: safeCondition,
        userId: auth.userId,
      });
      if (res.error) return res;
    }
  }

  revalidateEventEquipmentPaths(input.eventId);
  return {};
}
