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

  const code = sanitizeText(formData.get("code"), 32).toUpperCase();
  const name = sanitizeText(formData.get("name"), 120);
  const category = sanitizeText(formData.get("category"), 80);
  const totalQty = Number(formData.get("total_qty") ?? "0");
  const condition = String(formData.get("condition") ?? "baik").trim();

  if (!code || !name || !category) {
    return { error: "Kode, nama barang, dan kategori wajib diisi." };
  }
  if (!isSafeItemCode(code)) {
    return {
      error:
        "Kode barang hanya boleh huruf, angka, titik, strip (-), atau underscore (_) sepanjang 2–32 karakter.",
    };
  }
  if (!Number.isFinite(totalQty) || totalQty < 0) {
    return { error: "Jumlah stok tidak valid." };
  }
  if (condition !== "baik" && condition !== "rusak") {
    return { error: "Kondisi barang tidak valid." };
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return { error: "Koneksi database tidak tersedia." };

  const { error } = await supabase.from("items").insert({
    code,
    name,
    category,
    total_qty: Math.floor(totalQty),
    condition,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: `Kode barang "${code}" sudah terdaftar.` };
    }
    return { error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/inventori");
  revalidatePath("/karyawan/job");
  revalidatePath("/karyawan/barang");
  return { success: "Barang berhasil ditambahkan ke inventori." };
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
    .select("total_qty")
    .eq("id", itemId)
    .single<{ total_qty: number }>();

  if (!existing) {
    return { error: "Barang tidak ditemukan." };
  }

  const addedInt = Math.floor(addStock);
  const nextTotal = existing.total_qty + addedInt;

  const { error } = await supabase
    .from("items")
    .update({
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
        ? `Barang diperbarui dan stok bertambah +${addedInt}.`
        : "Data barang berhasil diperbarui.",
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
