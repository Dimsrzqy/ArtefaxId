export interface ExternalEventItem {
  id: string;
  event_id: string;
  name: string;
  qty: number;
  note: string | null;
  ready_checked_at?: string | null;
  returned_at?: string | null;
  return_condition?: "baik" | "rusak" | null;
}

export interface StoredExternalItemPayload {
  id: string;
  name: string;
  qty: number;
  note: string | null;
}

export interface ChecklistFallbackState {
  readyLoanIds: string[];
  readyExternalIds: string[];
  returnedExternal: Record<string, { at: string; condition: "baik" | "rusak" }>;
}

const MARKER_START = "<!--ARTEFAX_EXT_ITEMS:";
const CHECK_MARKER_START = "<!--ARTEFAX_EQUIP_CHECK:";
const MARKER_END = "-->";

function emptyChecklistState(): ChecklistFallbackState {
  return {
    readyLoanIds: [],
    readyExternalIds: [],
    returnedExternal: {},
  };
}

export function extractChecklistFallback(
  rawNotes: string | null | undefined
): ChecklistFallbackState {
  if (!rawNotes) return emptyChecklistState();
  const startIdx = rawNotes.indexOf(CHECK_MARKER_START);
  if (startIdx === -1) return emptyChecklistState();
  const endIdx = rawNotes.indexOf(MARKER_END, startIdx + CHECK_MARKER_START.length);
  if (endIdx === -1) return emptyChecklistState();

  const jsonPart = rawNotes
    .slice(startIdx + CHECK_MARKER_START.length, endIdx)
    .trim();
  try {
    const parsed = JSON.parse(jsonPart) as Partial<ChecklistFallbackState>;
    return {
      readyLoanIds: Array.isArray(parsed.readyLoanIds)
        ? parsed.readyLoanIds.filter((x): x is string => typeof x === "string")
        : [],
      readyExternalIds: Array.isArray(parsed.readyExternalIds)
        ? parsed.readyExternalIds.filter(
            (x): x is string => typeof x === "string"
          )
        : [],
      returnedExternal:
        parsed.returnedExternal && typeof parsed.returnedExternal === "object"
          ? parsed.returnedExternal
          : {},
    };
  } catch {
    return emptyChecklistState();
  }
}

export function stripChecklistMarker(
  rawNotes: string | null | undefined
): string | null {
  if (!rawNotes) return null;
  const startIdx = rawNotes.indexOf(CHECK_MARKER_START);
  if (startIdx === -1) return rawNotes.trim() || null;
  const endIdx = rawNotes.indexOf(MARKER_END, startIdx + CHECK_MARKER_START.length);
  if (endIdx === -1) return rawNotes.slice(0, startIdx).trim() || null;
  const before = rawNotes.slice(0, startIdx).trim();
  const after = rawNotes.slice(endIdx + MARKER_END.length).trim();
  return [before, after].filter(Boolean).join("\n").trim() || null;
}

export function mergeChecklistMarker(
  rawNotes: string | null | undefined,
  state: ChecklistFallbackState
): string | null {
  const withoutCheck = stripChecklistMarker(rawNotes);
  const hasData =
    state.readyLoanIds.length > 0 ||
    state.readyExternalIds.length > 0 ||
    Object.keys(state.returnedExternal).length > 0;
  if (!hasData) return withoutCheck;
  const marker = `${CHECK_MARKER_START}${JSON.stringify(state)}${MARKER_END}`;
  return withoutCheck ? `${withoutCheck}\n${marker}` : marker;
}

export function splitEventNotesAndExternalItems(
  rawNotes: string | null | undefined
): {
  cleanNotes: string | null;
  fallbackItems: StoredExternalItemPayload[];
} {
  const notesWithoutCheck = stripChecklistMarker(rawNotes);
  if (!notesWithoutCheck) {
    return { cleanNotes: null, fallbackItems: [] };
  }

  const startIdx = notesWithoutCheck.indexOf(MARKER_START);
  if (startIdx === -1) {
    const trimmed = notesWithoutCheck.trim();
    return { cleanNotes: trimmed || null, fallbackItems: [] };
  }

  const endIdx = notesWithoutCheck.indexOf(
    MARKER_END,
    startIdx + MARKER_START.length
  );
  const before = notesWithoutCheck.slice(0, startIdx).trim();

  if (endIdx === -1) {
    return { cleanNotes: before || null, fallbackItems: [] };
  }

  const after = notesWithoutCheck.slice(endIdx + MARKER_END.length).trim();
  const combinedClean = [before, after].filter(Boolean).join("\n").trim();
  const jsonPart = notesWithoutCheck
    .slice(startIdx + MARKER_START.length, endIdx)
    .trim();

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
