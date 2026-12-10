"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentSession } from "@/lib/supabase/auth";
import { isValidUuid, sanitizeText } from "@/lib/security/validate";

export interface CategoryActionState {
  error?: string;
  success?: string;
}

export async function createCategoryAction(
  _prevState: CategoryActionState,
  formData: FormData
): Promise<CategoryActionState> {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return { error: "Hanya admin aktif yang dapat menambah kategori." };
  }

  const name = sanitizeText(formData.get("name"), 80);
  if (name.length < 2) {
    return { error: "Nama kategori minimal 2 karakter." };
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return { error: "Koneksi database tidak tersedia." };

  const { error } = await supabase.from("item_categories").insert({ name });
  if (error) {
    if (error.code === "23505") {
      return { error: `Kategori "${name}" sudah ada.` };
    }
    return { error: error.message };
  }

  revalidatePath("/admin/kategori");
  revalidatePath("/admin/inventori");
  return { success: "Kategori berhasil ditambahkan." };
}

export async function updateCategoryAction(
  _prevState: CategoryActionState,
  formData: FormData
): Promise<CategoryActionState> {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return { error: "Hanya admin aktif yang dapat mengubah kategori." };
  }

  const categoryId = String(formData.get("category_id") ?? "").trim();
  const oldName = sanitizeText(formData.get("old_name"), 80);
  const name = sanitizeText(formData.get("name"), 80);

  if (!isValidUuid(categoryId) || name.length < 2) {
    return { error: "Nama kategori minimal 2 karakter." };
  }

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return { error: "Koneksi database tidak tersedia." };

  const { error } = await supabase
    .from("item_categories")
    .update({ name })
    .eq("id", categoryId);

  if (error) {
    if (error.code === "23505") {
      return { error: `Kategori "${name}" sudah ada.` };
    }
    return { error: error.message };
  }

  if (oldName && oldName !== name) {
    await supabase
      .from("items")
      .update({ category: name, updated_at: new Date().toISOString() })
      .eq("category", oldName);
  }

  revalidatePath("/admin/kategori");
  revalidatePath("/admin/inventori");
  return { success: "Kategori berhasil diperbarui." };
}

export async function deleteCategoryAction(formData: FormData) {
  const { user, profile } = await getCurrentSession();
  if (!user || !profile || profile.role !== "admin" || profile.status !== "aktif") {
    return;
  }

  const categoryId = String(formData.get("category_id") ?? "").trim();
  if (!isValidUuid(categoryId)) return;

  const supabase = createAdminClient() ?? (await createClient());
  if (!supabase) return;

  await supabase.from("item_categories").delete().eq("id", categoryId);

  revalidatePath("/admin/kategori");
  revalidatePath("/admin/inventori");
}
