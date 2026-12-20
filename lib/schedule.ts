export interface ScheduledEventWindow {
  id: string;
  title: string;
  location_name: string;
  starts_at: string;
  ends_at: string;
  status: "terjadwal" | "berlangsung" | "selesai" | "dibatalkan";
}

export function isTimeRangeOverlapping(
  startA: string | Date,
  endA: string | Date,
  startB: string | Date,
  endB: string | Date
): boolean {
  const aStart = new Date(startA).getTime();
  const aEnd = new Date(endA).getTime();
  const bStart = new Date(startB).getTime();
  const bEnd = new Date(endB).getTime();

  if (
    Number.isNaN(aStart) ||
    Number.isNaN(aEnd) ||
    Number.isNaN(bStart) ||
    Number.isNaN(bEnd)
  ) {
    return false;
  }

  // Dua jadwal beririsan jika dan hanya jika mulai A < selesai B DAN selesai A > mulai B.
  // Jadwal berurutan (misal 08:00-12:00 dan 12:00-16:00) TIDAK bentrok.
  return aStart < bEnd && aEnd > bStart;
}

export function isSameWibDate(dateA: string | Date, dateB: string | Date): boolean {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const a = new Date(dateA);
  const b = new Date(dateB);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return false;
  return fmt.format(a) === fmt.format(b);
}

export function formatWibTimeRange(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "-";
  }

  const timeOpts: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  };
  const dateOpts: Intl.DateTimeFormatOptions = {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  };

  const startDateLabel = new Intl.DateTimeFormat("id-ID", dateOpts).format(start);
  const startTimeLabel = new Intl.DateTimeFormat("id-ID", timeOpts).format(start);
  const endTimeLabel = new Intl.DateTimeFormat("id-ID", timeOpts).format(end);

  if (isSameWibDate(start, end)) {
    return `${startDateLabel}, ${startTimeLabel}-${endTimeLabel} WIB`;
  }

  const endDateLabel = new Intl.DateTimeFormat("id-ID", dateOpts).format(end);
  return `${startDateLabel} ${startTimeLabel} s.d. ${endDateLabel} ${endTimeLabel} WIB`;
}

export function formatWibClockRange(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "-";
  }
  const timeOpts: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  };
  const startTimeLabel = new Intl.DateTimeFormat("id-ID", timeOpts).format(start);
  const endTimeLabel = new Intl.DateTimeFormat("id-ID", timeOpts).format(end);
  return `${startTimeLabel}-${endTimeLabel} WIB`;
}

export function isEventFinished(
  event: Pick<ScheduledEventWindow, "ends_at" | "status">,
  now: Date = new Date()
): boolean {
  if (event.status === "selesai") return true;
  if (event.status === "dibatalkan") return false;
  const endMs = new Date(event.ends_at).getTime();
  if (Number.isNaN(endMs)) return false;
  return endMs <= now.getTime();
}

export function getEffectiveEventStatus(
  event: Pick<ScheduledEventWindow, "starts_at" | "ends_at" | "status">,
  now: Date = new Date()
): ScheduledEventWindow["status"] {
  if (event.status === "dibatalkan") return "dibatalkan";
  if (isEventFinished(event, now)) return "selesai";
  const startMs = new Date(event.starts_at).getTime();
  if (
    event.status === "berlangsung" ||
    (!Number.isNaN(startMs) && startMs <= now.getTime())
  ) {
    return "berlangsung";
  }
  return "terjadwal";
}

export function findConflictingEvent(
  targetEvent: Pick<ScheduledEventWindow, "id" | "starts_at" | "ends_at">,
  assignedEvents: ScheduledEventWindow[],
  now: Date = new Date()
): ScheduledEventWindow | null {
  for (const existing of assignedEvents) {
    if (existing.id === targetEvent.id) continue;
    if (existing.status === "dibatalkan") continue;
    if (isEventFinished(existing, now)) continue;
    if (
      isTimeRangeOverlapping(
        targetEvent.starts_at,
        targetEvent.ends_at,
        existing.starts_at,
        existing.ends_at
      )
    ) {
      return existing;
    }
  }
  return null;
}

export interface WhatsappEquipmentLine {
  name: string;
  qty: number;
  note?: string | null;
}

export function buildEventAssignmentWhatsappUrl(params: {
  title: string;
  startsAt: string;
  endsAt: string;
  locationName: string;
  sharelocUrl?: string | null;
  clientName?: string | null;
  notes?: string | null;
  teamMembers: { full_name: string; duty: string; is_pic: boolean }[];
  equipmentItems?: WhatsappEquipmentLine[];
}): string {
  const lines: string[] = [
    "*PENUGASAN EVENT ARTEFAX*",
    "",
    `*Acara:* ${params.title}`,
    `*Jadwal:* ${formatWibTimeRange(params.startsAt, params.endsAt)}`,
    `*Lokasi:* ${params.locationName}`,
  ];

  if (params.sharelocUrl) {
    lines.push(`*Maps:* ${params.sharelocUrl}`);
  }
  if (params.clientName) {
    lines.push(`*Klien:* ${params.clientName}`);
  }

  if (params.teamMembers.length > 0) {
    lines.push("", `*Tim Bertugas (${params.teamMembers.length} orang):*`);
    params.teamMembers.forEach((member, idx) => {
      const roleLabel = member.is_pic ? "PIC Barang" : member.duty || "Kru";
      lines.push(`${idx + 1}. ${member.full_name} (${roleLabel})`);
    });
  }

  if (params.equipmentItems && params.equipmentItems.length > 0) {
    lines.push("", "*Alat Dibawa:*");
    params.equipmentItems.forEach((item, idx) => {
      const notePart = item.note ? ` - ${item.note}` : "";
      lines.push(`${idx + 1}. ${item.name} (${item.qty})${notePart}`);
    });
  }

  if (params.notes) {
    lines.push("", `*Catatan:* ${params.notes}`);
  }

  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
}
