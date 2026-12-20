import type { SupabaseClient } from "@supabase/supabase-js";
import {
  extractChecklistFallback,
  mergeChecklistMarker,
  mergeEventNotesAndExternalItems,
  splitEventNotesAndExternalItems,
  type ExternalEventItem,
  type StoredExternalItemPayload,
} from "@/lib/external-items";

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("event_external_items")
  );
}

export async function fetchExternalItemsByEventIds(
  supabase: SupabaseClient,
  eventsWithNotes: { id: string; notes: string | null }[]
): Promise<Map<string, ExternalEventItem[]>> {
  const map = new Map<string, ExternalEventItem[]>();
  if (eventsWithNotes.length === 0) return map;

  for (const ev of eventsWithNotes) {
    const { fallbackItems } = splitEventNotesAndExternalItems(ev.notes);
    if (fallbackItems.length > 0) {
      map.set(
        ev.id,
        fallbackItems.map((item) => ({
          ...item,
          event_id: ev.id,
        }))
      );
    }
  }

  const eventIds = eventsWithNotes.map((e) => e.id);
  const { data, error } = await supabase
    .from("event_external_items")
    .select("id, event_id, name, qty, note")
    .in("event_id", eventIds)
    .order("created_at", { ascending: true })
    .returns<ExternalEventItem[]>();

  if (!error && data) {
    for (const row of data) {
      const list = map.get(row.event_id) ?? [];
      if (!list.some((existing) => existing.id === row.id)) {
        list.push(row);
      }
      map.set(row.event_id, list);
    }
  }

  return map;
}

export async function insertExternalItemsForEvent(
  supabase: SupabaseClient,
  eventId: string,
  items: { name: string; qty: number; note: string | null }[]
): Promise<{ error?: string }> {
  if (items.length === 0) return {};

  const { error } = await supabase.from("event_external_items").insert(
    items.map((item) => ({
      event_id: eventId,
      name: item.name,
      qty: item.qty,
      note: item.note,
    }))
  );

  if (!error) {
    return {};
  }

  if (!isMissingTableError(error)) {
    return { error: error.message };
  }

  const { data: ev, error: readErr } = await supabase
    .from("events")
    .select("notes")
    .eq("id", eventId)
    .single<{ notes: string | null }>();

  if (readErr || !ev) {
    return { error: readErr?.message ?? "Event tidak ditemukan." };
  }

  const { cleanNotes, fallbackItems } = splitEventNotesAndExternalItems(ev.notes);
  const appended: StoredExternalItemPayload[] = [
    ...fallbackItems,
    ...items.map((item) => ({
      id: crypto.randomUUID(),
      name: item.name,
      qty: item.qty,
      note: item.note,
    })),
  ];

  const existingCheck = extractChecklistFallback(ev.notes);
  const merged = mergeChecklistMarker(
    mergeEventNotesAndExternalItems(cleanNotes, appended),
    existingCheck
  );
  const { error: updateErr } = await supabase
    .from("events")
    .update({ notes: merged, updated_at: new Date().toISOString() })
    .eq("id", eventId);

  if (updateErr) {
    return { error: updateErr.message };
  }
  return {};
}

export async function deleteExternalItemFromEvent(
  supabase: SupabaseClient,
  eventId: string,
  externalItemId: string
): Promise<void> {
  const { error } = await supabase
    .from("event_external_items")
    .delete()
    .eq("id", externalItemId)
    .eq("event_id", eventId);

  if (!error || isMissingTableError(error)) {
    const { data: ev } = await supabase
      .from("events")
      .select("notes")
      .eq("id", eventId)
      .maybeSingle<{ notes: string | null }>();

    if (ev?.notes) {
      const { cleanNotes, fallbackItems } = splitEventNotesAndExternalItems(
        ev.notes
      );
      const remaining = fallbackItems.filter((i) => i.id !== externalItemId);
      if (remaining.length !== fallbackItems.length) {
        const existingCheck = extractChecklistFallback(ev.notes);
        delete existingCheck.returnedExternal[externalItemId];
        existingCheck.readyExternalIds = existingCheck.readyExternalIds.filter(
          (id) => id !== externalItemId
        );
        const merged = mergeChecklistMarker(
          mergeEventNotesAndExternalItems(cleanNotes, remaining),
          existingCheck
        );
        await supabase
          .from("events")
          .update({ notes: merged, updated_at: new Date().toISOString() })
          .eq("id", eventId);
      }
    }
  }
}
