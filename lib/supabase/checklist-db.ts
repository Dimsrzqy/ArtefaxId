import type { SupabaseClient } from "@supabase/supabase-js";
import {
  extractChecklistFallback,
  mergeChecklistMarker,
  type ChecklistFallbackState,
} from "@/lib/external-items";

export interface EventChecklistSnapshot {
  readyLoanIds: Set<string>;
  readyExternalIds: Set<string>;
  returnedExternalMap: Map<
    string,
    { at: string; condition: "baik" | "rusak" }
  >;
}

function isMissingColumnError(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("ready_checked_at") ||
    msg.includes("return_condition") ||
    msg.includes("returned_at") ||
    msg.includes("event_external_items")
  );
}

/**
 * Mengambil status checklist siap bawa & kembali untuk sekumpulan event.
 * Menggabungkan kolom database (jika migrasi sudah dijalankan) dan penanda
 * fallback di events.notes agar fitur tetap berjalan aman di database lama.
 */
export async function fetchChecklistSnapshotsByEventIds(
  supabase: SupabaseClient,
  eventsWithNotes: { id: string; notes: string | null }[]
): Promise<Map<string, EventChecklistSnapshot>> {
  const result = new Map<string, EventChecklistSnapshot>();
  if (eventsWithNotes.length === 0) return result;

  const eventIds = eventsWithNotes.map((e) => e.id);
  for (const ev of eventsWithNotes) {
    const fallback = extractChecklistFallback(ev.notes);
    const returnedMap = new Map<
      string,
      { at: string; condition: "baik" | "rusak" }
    >();
    for (const [extId, val] of Object.entries(fallback.returnedExternal)) {
      if (val && typeof val.at === "string") {
        returnedMap.set(extId, {
          at: val.at,
          condition: val.condition === "rusak" ? "rusak" : "baik",
        });
      }
    }
    result.set(ev.id, {
      readyLoanIds: new Set(fallback.readyLoanIds),
      readyExternalIds: new Set(fallback.readyExternalIds),
      returnedExternalMap: returnedMap,
    });
  }

  const [loansCheckRes, extCheckRes] = await Promise.all([
    supabase
      .from("loans")
      .select("id, event_id, ready_checked_at")
      .in("event_id", eventIds)
      .not("ready_checked_at", "is", null)
      .returns<{ id: string; event_id: string | null; ready_checked_at: string | null }[]>(),
    supabase
      .from("event_external_items")
      .select("id, event_id, ready_checked_at, returned_at, return_condition")
      .in("event_id", eventIds)
      .returns<
        {
          id: string;
          event_id: string;
          ready_checked_at: string | null;
          returned_at: string | null;
          return_condition: "baik" | "rusak" | null;
        }[]
      >(),
  ]);

  if (!loansCheckRes.error && loansCheckRes.data) {
    for (const row of loansCheckRes.data) {
      if (!row.event_id || !row.ready_checked_at) continue;
      result.get(row.event_id)?.readyLoanIds.add(row.id);
    }
  }

  if (!extCheckRes.error && extCheckRes.data) {
    for (const row of extCheckRes.data) {
      const snap = result.get(row.event_id);
      if (!snap) continue;
      if (row.ready_checked_at) {
        snap.readyExternalIds.add(row.id);
      }
      if (row.returned_at) {
        snap.returnedExternalMap.set(row.id, {
          at: row.returned_at,
          condition: row.return_condition === "rusak" ? "rusak" : "baik",
        });
      }
    }
  }

  return result;
}

async function updateFallbackState(
  supabase: SupabaseClient,
  eventId: string,
  mutate: (state: ChecklistFallbackState) => void
): Promise<{ error?: string }> {
  const { data: ev, error: readErr } = await supabase
    .from("events")
    .select("notes")
    .eq("id", eventId)
    .single<{ notes: string | null }>();

  if (readErr || !ev) {
    return { error: readErr?.message ?? "Event tidak ditemukan." };
  }

  const nextState = extractChecklistFallback(ev.notes);
  mutate(nextState);
  const merged = mergeChecklistMarker(ev.notes, nextState);
  const { error: updateErr } = await supabase
    .from("events")
    .update({ notes: merged, updated_at: new Date().toISOString() })
    .eq("id", eventId);

  if (updateErr) {
    return { error: updateErr.message };
  }
  return {};
}

export async function setLoanReadyState(
  supabase: SupabaseClient,
  params: {
    eventId: string;
    loanId: string;
    ready: boolean;
    userId: string;
  }
): Promise<{ error?: string }> {
  const nowIso = new Date().toISOString();
  const { error } = await supabase
    .from("loans")
    .update({
      ready_checked_at: params.ready ? nowIso : null,
      ready_checked_by: params.ready ? params.userId : null,
    })
    .eq("id", params.loanId)
    .eq("event_id", params.eventId);

  if (!error) return {};
  if (!isMissingColumnError(error)) {
    return { error: error.message };
  }

  return updateFallbackState(supabase, params.eventId, (state) => {
    const set = new Set(state.readyLoanIds);
    if (params.ready) {
      set.add(params.loanId);
    } else {
      set.delete(params.loanId);
    }
    state.readyLoanIds = Array.from(set);
  });
}

export async function setExternalReadyState(
  supabase: SupabaseClient,
  params: {
    eventId: string;
    externalItemId: string;
    ready: boolean;
    userId: string;
  }
): Promise<{ error?: string }> {
  const nowIso = new Date().toISOString();
  const { error } = await supabase
    .from("event_external_items")
    .update({
      ready_checked_at: params.ready ? nowIso : null,
      ready_checked_by: params.ready ? params.userId : null,
    })
    .eq("id", params.externalItemId)
    .eq("event_id", params.eventId);

  if (!error) return {};
  if (!isMissingColumnError(error)) {
    return { error: error.message };
  }

  return updateFallbackState(supabase, params.eventId, (state) => {
    const set = new Set(state.readyExternalIds);
    if (params.ready) {
      set.add(params.externalItemId);
    } else {
      set.delete(params.externalItemId);
    }
    state.readyExternalIds = Array.from(set);
  });
}

export async function setExternalReturnedState(
  supabase: SupabaseClient,
  params: {
    eventId: string;
    externalItemId: string;
    returned: boolean;
    condition: "baik" | "rusak";
    userId: string;
  }
): Promise<{ error?: string }> {
  const nowIso = new Date().toISOString();
  const { error } = await supabase
    .from("event_external_items")
    .update({
      returned_at: params.returned ? nowIso : null,
      return_condition: params.returned ? params.condition : null,
      returned_by: params.returned ? params.userId : null,
    })
    .eq("id", params.externalItemId)
    .eq("event_id", params.eventId);

  if (!error) return {};
  if (!isMissingColumnError(error)) {
    return { error: error.message };
  }

  return updateFallbackState(supabase, params.eventId, (state) => {
    if (params.returned) {
      state.returnedExternal[params.externalItemId] = {
        at: nowIso,
        condition: params.condition,
      };
    } else {
      delete state.returnedExternal[params.externalItemId];
    }
  });
}
