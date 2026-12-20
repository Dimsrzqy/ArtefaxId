"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentSession } from "@/lib/supabase/auth";
import {
  isSafeItemCode,
  isValidUuid,
  sanitizeText,
} from "@/lib/security/validate";
import {
  generateNextItemCode,
  getCategoryCodePrefix,
} from "@/lib/item-code";

export interface ItemActionState {
  error?: string;
  success?: string;
}

export async function createItemAction(
  _prevState: ItemActionState,
  formData: FormData
): Promise<ItemActionState> {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return { error: "Hanya admin aktif yang dapat menambahkan barang." };
  }

  const name = sanitizeText(formData.get("name"), 120);
  const category = sanitizeText(formData.get("category"), 80);
  const totalQty = Number(formData.get("total_qty") ?? "0");
  const condition = String(formData.get("condition") ?? "baik").trim();

  if (!name || !category) {
    return { error: "Nama barang dan kategori wajib diisi." };
  }
  if (!Number.isFinite(totalQty) || totalQty < 0) {
    return { error: "Jumlah stok tidak valid." };
  }
  if (condition !== "baik" && condition !== "rusak") {
    return { error: "Kondisi barang tidak valid." };
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return { error: "Koneksi database tidak tersedia." };

  const prefix = getCategoryCodePrefix(category);
  const { data: existingRows } = await supabase
    .from("items")
    .select("code")
    .ilike("code", `${prefix}-%`)
    .returns<{ code: string }[]>();

  const existingCodes = (existingRows ?? []).map((r) => r.code);
  const code = generateNextItemCode(category, existingCodes);

  if (!isSafeItemCode(code)) {
    return { error: "Gagal membuat kode barang otomatis yang valid." };
  }

  const { error } = await supabase.from("items").insert({
    code,
    name,
    category,
    total_qty: Math.floor(totalQty),
    condition,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        error: `Kode barang "${code}" baru saja terpakai. Silakan klik Simpan Barang sekali lagi.`,
      };
    }
    return { error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/inventori");
  revalidatePath("/karyawan/job");
  revalidatePath("/karyawan/barang");
  return {
    success: `Barang berhasil ditambahkan dengan kode ${code}.`,
  };
}

export async function updateItemAction(
  _prevState: ItemActionState,
  formData: FormData
): Promise<ItemActionState> {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return { error: "Hanya admin aktif yang dapat mengubah barang." };
  }

  const itemId = String(formData.get("item_id") ?? "").trim();
  const name = sanitizeText(formData.get("name"), 120);
  const category = sanitizeText(formData.get("category"), 80);
  const condition = String(formData.get("condition") ?? "baik").trim();
  const addStock = Number(formData.get("add_stock") ?? "0");
  const stockNotes = sanitizeText(formData.get("stock_notes"), 300);

  if (!isValidUuid(itemId) || !name || !category) {
    return { error: "Nama barang dan kategori wajib diisi." };
  }
  if (condition !== "baik" && condition !== "rusak") {
    return { error: "Kondisi barang tidak valid." };
  }
  if (!Number.isFinite(addStock) || addStock < 0) {
    return { error: "Jumlah tambahan stok tidak valid." };
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return { error: "Koneksi database tidak tersedia." };

  const { data: existing } = await supabase
    .from("items")
    .select("code, category, total_qty")
    .eq("id", itemId)
    .single<{ code: string; category: string; total_qty: number }>();

  if (!existing) {
    return { error: "Barang tidak ditemukan." };
  }

  let nextCode = existing.code;
  if (existing.category !== category) {
    const prefix = getCategoryCodePrefix(category);
    const { data: existingRows } = await supabase
      .from("items")
      .select("code")
      .ilike("code", `${prefix}-%`)
      .neq("id", itemId)
      .returns<{ code: string }[]>();

    nextCode = generateNextItemCode(
      category,
      (existingRows ?? []).map((r) => r.code)
    );
  }

  const addedInt = Math.floor(addStock);
  const nextTotal = existing.total_qty + addedInt;

  const { error } = await supabase
    .from("items")
    .update({
      code: nextCode,
      name,
      category,
      condition,
      total_qty: nextTotal,
      updated_at: new Date().toISOString(),
    })
    .eq("id", itemId);

  if (error) return { error: error.message };

  if (addedInt > 0) {
    await supabase.from("item_stock_logs").insert({
      item_id: itemId,
      added_qty: addedInt,
      added_by: user.id,
      notes: stockNotes || null,
    });
  }

  revalidatePath("/admin");
  revalidatePath("/admin/inventori");
  revalidatePath("/karyawan/job");
  revalidatePath("/karyawan/barang");
  return {
    success:
      addedInt > 0
        ? `Barang diperbarui (${nextCode}) dan stok bertambah +${addedInt}.`
        : `Data barang berhasil diperbarui (${nextCode}).`,
  };
}

export async function deleteItemAction(formData: FormData) {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return;
  }

  const itemId = String(formData.get("item_id") ?? "").trim();
  if (!isValidUuid(itemId)) return;

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return;

  await supabase.from("items").delete().eq("id", itemId);

  revalidatePath("/admin");
  revalidatePath("/admin/inventori");
  revalidatePath("/karyawan/job");
  revalidatePath("/karyawan/barang");
}
