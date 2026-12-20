export interface ExternalEventItem {
  id: string;
  event_id: string;
  name: string;
  qty: number;
  note: string | null;
}

export interface StoredExternalItemPayload {
  id: string;
  name: string;
  qty: number;
  note: string | null;
}

const MARKER_START = "<!--ARTEFAX_EXT_ITEMS:";
const MARKER_END = "-->";

export function splitEventNotesAndExternalItems(rawNotes: string | null | undefined): {
  cleanNotes: string | null;
  fallbackItems: StoredExternalItemPayload[];
} {
  if (!rawNotes) {
    return { cleanNotes: null, fallbackItems: [] };
  }

  const startIdx = rawNotes.indexOf(MARKER_START);
  if (startIdx === -1) {
    const trimmed = rawNotes.trim();
    return { cleanNotes: trimmed || null, fallbackItems: [] };
  }

  const endIdx = rawNotes.indexOf(MARKER_END, startIdx + MARKER_START.length);
  const before = rawNotes.slice(0, startIdx).trim();

  if (endIdx === -1) {
    return { cleanNotes: before || null, fallbackItems: [] };
  }

  const after = rawNotes.slice(endIdx + MARKER_END.length).trim();
  const combinedClean = [before, after].filter(Boolean).join("\n").trim();
  const jsonPart = rawNotes.slice(startIdx + MARKER_START.length, endIdx).trim();

  try {
    const parsed = JSON.parse(jsonPart);
    if (!Array.isArray(parsed)) {
      return { cleanNotes: combinedClean || null, fallbackItems: [] };
    }
    const validItems: StoredExternalItemPayload[] = [];
    for (const entry of parsed) {
      if (
        entry &&
        typeof entry === "object" &&
        typeof entry.id === "string" &&
        typeof entry.name === "string"
      ) {
        const qty =
          typeof entry.qty === "number" && entry.qty > 0
            ? Math.floor(entry.qty)
            : 1;
        const note =
          typeof entry.note === "string" && entry.note.trim()
            ? entry.note.trim()
            : null;
        validItems.push({
          id: entry.id,
          name: entry.name.trim(),
          qty,
          note,
        });
      }
    }
    return { cleanNotes: combinedClean || null, fallbackItems: validItems };
  } catch {
    return { cleanNotes: combinedClean || null, fallbackItems: [] };
  }
}

export function mergeEventNotesAndExternalItems(
  cleanNotes: string | null | undefined,
  items: StoredExternalItemPayload[]
): string | null {
  const base = (cleanNotes ?? "").trim();
  if (items.length === 0) {
    return base || null;
  }
  const serialized = `${MARKER_START}${JSON.stringify(items)}${MARKER_END}`;
  return base ? `${base}\n${serialized}` : serialized;
}
