import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Menandai event yang waktu selesainya (ends_at) sudah lewat sebagai 'selesai'
 * secara otomatis agar status event selalu akurat dan kru langsung bebas ditugaskan lagi.
 */
export async function syncExpiredEventsStatus(
  supabase: SupabaseClient
): Promise<void> {
  const nowIso = new Date().toISOString();
  await supabase
    .from("events")
    .update({ status: "selesai", updated_at: nowIso })
    .in("status", ["terjadwal", "berlangsung"])
    .lte("ends_at", nowIso);
}
