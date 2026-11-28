const NORMALIZED_WHATSAPP_PATTERN = /^628\d{7,12}$/;

/**
 * Menormalisasi nomor WhatsApp Indonesia menjadi format kanonik `628...` (10–15 digit).
 *
 * Format yang diterima:
 * - `0812-3456-7890` -> `6281234567890`
 * - `+62 812 3456 7890` -> `6281234567890`
 * - `6281234567890` -> `6281234567890`
 * - `+62 (0) 812-3456-7890` -> `6281234567890`
 *
 * Mengembalikan `null` bila mengandung karakter tidak valid, bukan awalan seluler Indonesia,
 * atau panjang total di luar 10–15 digit.
 */
export function normalizeIndonesianPhone(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return null;
  }

  // Hapus pemisah format umum: spasi, tanda hubung, kurung, titik
  let cleaned = trimmed.replace(/[\s\-().]/g, "");

  // Izinkan tanda '+' hanya di awal string
  if (cleaned.startsWith("+")) {
    cleaned = cleaned.slice(1);
  }

  // Tolak jika masih ada karakter non-digit (huruf, simbol, '+' ganda, dll.)
  if (!/^\d+$/.test(cleaned)) {
    return null;
  }

  if (cleaned.startsWith("08")) {
    cleaned = `62${cleaned.slice(1)}`;
  } else if (cleaned.startsWith("6208")) {
    // Kasus umum tamu mengetik "+62 08..." atau "+62 (0)8..."
    cleaned = `62${cleaned.slice(3)}`;
  }

  if (!NORMALIZED_WHATSAPP_PATTERN.test(cleaned)) {
    return null;
  }

  return cleaned;
}

/**
 * Memeriksa apakah string merupakan nomor WhatsApp Indonesia yang valid.
 */
export function isValidIndonesianPhone(rawInput: string): boolean {
  return normalizeIndonesianPhone(rawInput) !== null;
}

/**
 * Memformat nomor WhatsApp ternormalisasi (`628...`) untuk tampilan UI yang mudah dibaca.
 * Contoh: `6281234567890` -> `+62 812-3456-7890`
 */
export function formatWhatsappDisplay(rawInput: string): string {
  const normalized = normalizeIndonesianPhone(rawInput);
  if (!normalized) {
    return rawInput;
  }

  const localPart = normalized.slice(2); // 8xxxxxxxxx
  const groups = localPart.match(/^(\d{3})(\d{4})(\d+)$/);
  if (!groups) {
    return `+62 ${localPart}`;
  }

  return `+62 ${groups[1]}-${groups[2]}-${groups[3]}`;
}
