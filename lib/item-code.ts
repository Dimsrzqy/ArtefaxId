/**
 * Mengambil prefix kode barang (2-3 huruf kapital/angka) secara dinamis
 * dari nama kategori apa pun, termasuk kategori baru yang ditambahkan admin.
 * Contoh:
 * - "Kamera" -> "KAM"
 * - "Audio" -> "AUD"
 * - "Kabel & Kelistrikan" -> "KAB"
 * - "LED VIDEOTRON" -> "LED"
 * - "HT" -> "HT"
 */
export function getCategoryCodePrefix(categoryName: string): string {
  const cleaned = categoryName.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (cleaned.length >= 3) {
    return cleaned.slice(0, 3);
  }
  if (cleaned.length >= 2) {
    return cleaned;
  }
  if (cleaned.length === 1) {
    return `${cleaned}RG`;
  }
  return "BRG";
}

/**
 * Menghasilkan kode barang otomatis berikutnya berdasarkan kategori dan daftar kode yang sudah ada.
 * Format: {PREFIX}-{NNN}, contoh: KAM-001, KAM-002, AUD-001.
 */
export function generateNextItemCode(
  categoryName: string,
  existingCodes: string[] = []
): string {
  const prefix = getCategoryCodePrefix(categoryName);
  const pattern = new RegExp(`^${prefix}-(\\d+)$`, "i");

  let maxNumber = 0;
  for (const rawCode of existingCodes) {
    const match = rawCode.trim().match(pattern);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNumber) {
        maxNumber = parsed;
      }
    }
  }

  const nextNumber = maxNumber + 1;
  return `${prefix}-${String(nextNumber).padStart(3, "0")}`;
}
