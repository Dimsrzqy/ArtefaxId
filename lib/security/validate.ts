const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ITEM_CODE_REGEX = /^[A-Z0-9._-]{2,32}$/;
const WA_REGEX = /^62[0-9]{8,15}$/;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export function sanitizeText(raw: unknown, maxLength = 200): string {
  const str = String(raw ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
  return str.length > maxLength ? str.slice(0, maxLength) : str;
}

export function isValidEmail(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.length <= 254 && EMAIL_REGEX.test(trimmed);
}

export function normalizeSafeWhatsapp(raw: unknown): string {
  const digits = String(raw ?? "").replace(/[^0-9]/g, "");
  if (!digits) return "";
  const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  return normalized.slice(0, 17);
}

export function isValidWhatsapp(normalized: string): boolean {
  return WA_REGEX.test(normalized);
}

export function isSafeHttpsUrl(raw: string): boolean {
  if (!raw || raw.length > 500) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function isSafeItemCode(code: string): boolean {
  return ITEM_CODE_REGEX.test(code);
}

export function escapeIlikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}
